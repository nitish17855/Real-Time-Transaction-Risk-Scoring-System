import sys
import os
import json
import time
import pickle
import math
import pandas as pd
import numpy as np
import psycopg2
from confluent_kafka import Consumer, Producer, KafkaError

def log_stderr(msg):
    sys.stderr.write(f"[PYTHON ML KAFKA] [{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}\n")
    sys.stderr.flush()

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    ml_dir = os.path.abspath(os.path.join(script_dir, "..", "Ml"))
    
    model_path = os.getenv("MODEL_PATH", os.path.join(ml_dir, "risk_model.pkl"))
    metadata_path = os.getenv("METADATA_PATH", os.path.join(ml_dir, "model_metadata.json"))
    threshold_path = os.getenv("THRESHOLD_PATH", os.path.join(ml_dir, "threshold.json"))
    kafka_servers = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "localhost:9092")
    database_url = os.getenv("DATABASE_URL", "postgresql://postgres:mypassword@db:5432/postgres")

    log_stderr(f"Starting ML Kafka Daemon Process (PID: {os.getpid()})")
    log_stderr(f"Loading model from: {model_path}")

    # 1. Load Model
    if not os.path.exists(model_path):
        log_stderr(f"CRITICAL ERROR: Model file not found at {model_path}")
        sys.exit(1)

    try:
        with open(model_path, "rb") as f:
            model = pickle.load(f)
    except Exception as e:
        log_stderr(f"CRITICAL ERROR: Failed to deserialize model: {str(e)}")
        sys.exit(1)

    # 2. Load Metadata
    metadata = {}
    if os.path.exists(metadata_path):
        try:
            with open(metadata_path, "r") as f:
                metadata = json.load(f)
            log_stderr(f"Loaded Metadata: Version {metadata.get('modelVersion')}, Features: {len(metadata.get('features', []))}")
        except Exception as e:
            log_stderr(f"WARNING: Failed to load metadata: {str(e)}")

    # 3. Load Thresholds
    approve_threshold = 0.30
    reject_threshold = 0.70
    if os.path.exists(threshold_path):
        try:
            with open(threshold_path, "r") as f:
                threshold_cfg = json.load(f)
                approve_threshold = float(threshold_cfg.get("approveThreshold", 0.30))
                reject_threshold = float(threshold_cfg.get("rejectThreshold", 0.70))
            log_stderr(f"Loaded Thresholds: Approve < {approve_threshold}, Reject >= {reject_threshold}")
        except Exception as e:
            log_stderr(f"WARNING: Failed to load threshold config: {str(e)}")

    # 4. Model Feature Validation
    model_features = getattr(model, "feature_names_in_", None)
    if model_features is None and "features" in metadata:
        model_features = np.array(metadata["features"])

    if model_features is None:
        log_stderr("CRITICAL ERROR: Feature names could not be determined from model or metadata")
        sys.exit(1)

    feature_names = list(model_features)
    log_stderr(f"Model startup validation successful. Feature list ({len(feature_names)}): {feature_names}")

    # 5. Connect to PostgreSQL
    log_stderr(f"Connecting to database...")
    try:
        db_conn = psycopg2.connect(database_url)
        log_stderr("✅ Connected to PostgreSQL database successfully.")
    except Exception as e:
        log_stderr(f"CRITICAL ERROR: Failed to connect to PostgreSQL database: {str(e)}")
        sys.exit(1)

    # 6. Connect to Kafka (Consumer & Producer)
    log_stderr(f"Connecting to Kafka brokers at: {kafka_servers}...")
    try:
        consumer_conf = {
            'bootstrap.servers': kafka_servers,
            'group.id': 'python-ml-consumer-group',
            'auto.offset.reset': 'latest',
            'enable.auto.commit': True
        }
        consumer = Consumer(consumer_conf)
        consumer.subscribe(['transactions'])
        log_stderr("✅ Kafka Consumer subscribed to topic 'transactions'.")

        producer_conf = {
            'bootstrap.servers': kafka_servers
        }
        producer = Producer(producer_conf)
        log_stderr("✅ Kafka Producer initialized for 'ml-telemetry'.")
    except Exception as e:
        log_stderr(f"CRITICAL ERROR: Failed to initialize Kafka client: {str(e)}")
        sys.exit(1)

    def publish_telemetry(event, txn_id, data=None):
        payload = {
            'event': event,
            'transactionId': txn_id,
            'timestamp': new_iso_timestamp(),
            'data': data or {}
        }
        try:
            producer.produce('ml-telemetry', value=json.dumps(payload).encode('utf-8'))
            producer.flush(0.1) # short flush to avoid blocking
        except Exception as e:
            log_stderr(f"Telemetry publishing failed for {txn_id}: {str(e)}")

    def new_iso_timestamp():
        return time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())

    # 7. Consume-Process-Predict Loop
    log_stderr("🚀 Python ML Kafka Consumer Loop Started.")
    while True:
        try:
            msg = consumer.poll(timeout=1.0)
            if msg is None:
                continue
            if msg.error():
                if msg.error().code() == KafkaError._PARTITION_EOF:
                    continue
                else:
                    log_stderr(f"Kafka Error: {msg.error()}")
                    continue

            # We have a valid message
            start_time = time.time()
            raw_val = msg.value().decode('utf-8')
            payload = json.loads(raw_val)

            txn_id = payload.get('transactionId')
            if not txn_id:
                log_stderr("Received event missing 'transactionId'")
                continue

            # Publish CONSUMED telemetry
            publish_telemetry('CONSUMED', txn_id)

            # Preprocessing & Inference
            try:
                is_stress_test = payload.get('isStressTest', False)
                amount = float(payload.get('amount', 0))
                oldbalanceOrg = float(payload.get('oldbalanceOrg', 0))
                newbalanceOrig = float(payload.get('newbalanceOrig', 0))
                oldbalanceDest = float(payload.get('oldbalanceDest', 0))
                newbalanceDest = float(payload.get('newbalanceDest', 0))
                t_type = payload.get('type')

                # Re-compute engineered features & encoding to match XGBoost training
                sender_balance_change = oldbalanceOrg - newbalanceOrig
                receiver_balance_change = newbalanceDest - oldbalanceDest

                type_CASH_OUT = 1.0 if t_type == 'CASH_OUT' else 0.0
                type_DEBIT = 1.0 if t_type == 'DEBIT' else 0.0
                type_PAYMENT = 1.0 if t_type == 'PAYMENT' else 0.0
                type_TRANSFER = 1.0 if t_type == 'TRANSFER' else 0.0

                featureMap = {
                    'amount': amount,
                    'oldbalanceOrg': oldbalanceOrg,
                    'newbalanceOrig': newbalanceOrig,
                    'oldbalanceDest': oldbalanceDest,
                    'newbalanceDest': newbalanceDest,
                    'sender_balance_change': sender_balance_change,
                    'receiver_balance_change': receiver_balance_change,
                    'type_CASH_OUT': type_CASH_OUT,
                    'type_DEBIT': type_DEBIT,
                    'type_PAYMENT': type_PAYMENT,
                    'type_TRANSFER': type_TRANSFER
                }

                # Construct feature row in exact order
                row_data = [featureMap[name] for name in feature_names]

                # Run XGBoost Inference
                df_input = pd.DataFrame([row_data], columns=feature_names)
                probabilities = model.predict_proba(df_input)[0]
                fraud_probability = float(probabilities[1]) if len(probabilities) > 1 else float(probabilities[0])

                # Decision Engine logic
                if fraud_probability < approve_threshold:
                    decision = "APPROVE"
                    prediction = 0
                elif fraud_probability >= reject_threshold:
                    decision = "REJECT"
                    prediction = 1
                else:
                    decision = "REVIEW"
                    prediction = 1 if fraud_probability >= 0.5 else 0

                latency_ms = int((time.time() - start_time) * 1000)

                # Database updates in transaction
                cur = db_conn.cursor()
                try:
                    if is_stress_test:
                        # 1. Update existing stress transaction
                        cur.execute(
                            "UPDATE transactions SET status = %s WHERE reference = %s RETURNING id;",
                            ('FAILED_FRAUD' if decision == 'REJECT' else 'SUCCESS', txn_id)
                        )
                        res = cur.fetchone()
                        db_txn_id = res[0] if res else None

                        if db_txn_id:
                            # 2. Insert prediction log
                            cur.execute(
                                """
                                INSERT INTO prediction_logs (transaction_id, step, type, amount, oldbalance_org, newbalance_orig, oldbalance_dest, newbalance_dest, prediction, fraud_probability, decision, prediction_latency_ms, transaction_latency_ms)
                                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id;
                                """,
                                (db_txn_id, payload.get('step', 1), t_type, str(amount), str(oldbalanceOrg), str(newbalanceOrig), str(oldbalanceDest), str(newbalanceDest), prediction, str(round(fraud_probability, 4)), decision, latency_ms, latency_ms)
                            )
                            db_pred_log_id = cur.fetchone()[0]

                            # 3. Insert fraud alert if REJECT
                            if decision == 'REJECT':
                                cur.execute(
                                    """
                                    INSERT INTO fraud_alerts (prediction_log_id, account_id, severity, reason, status)
                                    VALUES (%s, NULL, 'CRITICAL', %s, 'OPEN');
                                    """,
                                    (db_pred_log_id, f"Stress Test: High anomaly probability {round(fraud_probability, 4)} for {t_type} of ${amount}")
                                )
                        db_conn.commit()
                    else:
                        # Real banking transaction execution
                        # 1. Get transaction and lock sender/receiver account rows in DB
                        sender_act = payload.get('senderAccount')
                        receiver_act = payload.get('receiverAccount')
                        sender_db_id = sender_act.get('id') if sender_act else None
                        receiver_db_id = receiver_act.get('id') if receiver_act else None

                        locked_sender = None
                        locked_receiver = None

                        if sender_db_id:
                            cur.execute("SELECT id, current_balance, status, version FROM accounts WHERE id = %s FOR UPDATE;", (sender_db_id,))
                            locked_sender = cur.fetchone() # (id, current_balance, status, version)
                        
                        if receiver_db_id:
                            cur.execute("SELECT id, current_balance, status, version FROM accounts WHERE id = %s FOR UPDATE;", (receiver_db_id,))
                            locked_receiver = cur.fetchone()

                        # Business rule checks (active status, sufficient balances)
                        sender_balance = float(locked_sender[1]) if locked_sender else 0.0
                        receiver_balance = float(locked_receiver[1]) if locked_receiver else 0.0
                        
                        is_valid = True
                        fail_reason = ""
                        fail_status = "FAILED_VALIDATION"

                        if t_type != 'CASH_IN' and locked_sender and sender_balance < amount:
                            is_valid = False
                            fail_reason = "Insufficient account balance."

                        if locked_sender and locked_sender[2] != 'ACTIVE':
                            is_valid = False
                            fail_reason = f"Sender account status is {locked_sender[2]}"
                            fail_status = "FAILED_SYSTEM"

                        if locked_receiver and locked_receiver[2] != 'ACTIVE':
                            is_valid = False
                            fail_reason = f"Receiver account status is {locked_receiver[2]}"
                            fail_status = "FAILED_SYSTEM"

                        # Retrieve transaction record from DB to get primary key ID
                        cur.execute("SELECT id FROM transactions WHERE reference = %s;", (txn_id,))
                        db_txn_res = cur.fetchone()
                        db_txn_id = db_txn_res[0] if db_txn_res else None

                        if not db_txn_id:
                            raise Exception(f"Transaction reference {txn_id} not found in database.")

                        if not is_valid:
                            # Update txn to failed validation/system
                            cur.execute("UPDATE transactions SET status = %s WHERE id = %s;", (fail_status, db_txn_id))
                            db_conn.commit()
                            publish_telemetry('ERROR', txn_id, {'error': fail_reason})
                            continue

                        # Execute balance mutations
                        if decision == 'REJECT':
                            # Mark transaction failed fraud
                            cur.execute("UPDATE transactions SET status = 'FAILED_FRAUD', old_balance_orig = %s, new_balance_orig = %s, old_balance_dest = %s, new_balance_dest = %s WHERE id = %s;",
                                        (str(oldbalanceOrg), str(oldbalanceOrg), str(oldbalanceDest), str(oldbalanceDest), db_txn_id))

                            # Store prediction log
                            cur.execute(
                                """
                                INSERT INTO prediction_logs (transaction_id, step, type, amount, oldbalance_org, newbalance_orig, oldbalance_dest, newbalance_dest, prediction, fraud_probability, decision, prediction_latency_ms, transaction_latency_ms)
                                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id;
                                """,
                                (db_txn_id, payload.get('step', 1), t_type, str(amount), str(oldbalanceOrg), str(oldbalanceOrg), str(oldbalanceDest), str(oldbalanceDest), prediction, str(round(fraud_probability, 4)), decision, latency_ms, latency_ms)
                            )
                            db_pred_log_id = cur.fetchone()[0]

                            # Create fraud alert
                            cur.execute(
                                """
                                INSERT INTO fraud_alerts (prediction_log_id, account_id, severity, reason, status)
                                VALUES (%s, %s, 'CRITICAL', %s, 'OPEN');
                                """,
                                (db_pred_log_id, sender_db_id or receiver_db_id, f"High ML Fraud Risk Score ({round(fraud_probability*100, 2)}%). Transaction blocked.")
                            )
                        else:
                            # Apply balance changes
                            new_orig = oldbalanceOrg
                            new_dest = oldbalanceDest
                            if t_type == 'CASH_IN':
                                new_orig = oldbalanceOrg + amount
                            elif t_type == 'TRANSFER':
                                new_orig = oldbalanceOrg - amount
                                new_dest = oldbalanceDest + amount
                            else:
                                new_orig = oldbalanceOrg - amount

                            # Update sender balance in DB with optimistic lock check
                            if locked_sender:
                                cur.execute(
                                    "UPDATE accounts SET current_balance = %s, version = version + 1, updated_at = NOW() WHERE id = %s AND version = %s RETURNING version;",
                                    (str(new_orig), sender_db_id, locked_sender[3])
                                )
                                if not cur.fetchone():
                                    raise Exception("Optimistic concurrency lock conflict on sender account.")

                            # Update receiver balance
                            if locked_receiver and t_type == 'TRANSFER':
                                cur.execute(
                                    "UPDATE accounts SET current_balance = %s, version = version + 1, updated_at = NOW() WHERE id = %s AND version = %s RETURNING version;",
                                    (str(new_dest), receiver_db_id, locked_receiver[3])
                                )
                                if not cur.fetchone():
                                    raise Exception("Optimistic concurrency lock conflict on receiver account.")

                            # Update transaction record status to SUCCESS
                            cur.execute("UPDATE transactions SET status = 'SUCCESS', old_balance_orig = %s, new_balance_orig = %s, old_balance_dest = %s, new_balance_dest = %s WHERE id = %s;",
                                        (str(oldbalanceOrg), str(new_orig), str(oldbalanceDest), str(new_dest), db_txn_id))

                            # Store prediction log
                            cur.execute(
                                """
                                INSERT INTO prediction_logs (transaction_id, step, type, amount, oldbalance_org, newbalance_orig, oldbalance_dest, newbalance_dest, prediction, fraud_probability, decision, prediction_latency_ms, transaction_latency_ms)
                                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id;
                                """,
                                (db_txn_id, payload.get('step', 1), t_type, str(amount), str(oldbalanceOrg), str(new_orig), str(oldbalanceDest), str(new_dest), prediction, str(round(fraud_probability, 4)), decision, latency_ms, latency_ms)
                            )
                            db_pred_log_id = cur.fetchone()[0]

                            # Create fraud alert if REVIEW
                            if decision == 'REVIEW':
                                cur.execute(
                                    """
                                    INSERT INTO fraud_alerts (prediction_log_id, account_id, severity, reason, status)
                                    VALUES (%s, %s, 'HIGH', %s, 'OPEN');
                                    """,
                                    (db_pred_log_id, sender_db_id or receiver_db_id, f"Medium ML Fraud Risk Score ({round(fraud_probability*100, 2)}%). Flagged for Compliance Review.")
                                )
                        
                        db_conn.commit()

                    # Publish PREDICTED telemetry
                    publish_telemetry('PREDICTED', txn_id, {
                        'fraudProbability': round(fraud_probability, 4),
                        'decision': decision,
                        'latencyMs': latency_ms
                    })

                except Exception as db_err:
                    db_conn.rollback()
                    raise db_err
                finally:
                    cur.close()

            except Exception as proc_err:
                log_stderr(f"Error processing transaction {txn_id}: {str(proc_err)}")
                publish_telemetry('ERROR', txn_id, {'error': str(proc_err)})
                # Update transaction status to system failure in database if it exists
                try:
                    cur = db_conn.cursor()
                    cur.execute("UPDATE transactions SET status = 'FAILED_SYSTEM' WHERE reference = %s;", (txn_id,))
                    db_conn.commit()
                    cur.close()
                except Exception as update_err:
                    log_stderr(f"Failed to update transaction status to FAILED_SYSTEM: {str(update_err)}")

        except Exception as loop_err:
            log_stderr(f"Loop error: {str(loop_err)}")
            # Try to reconnect to database if connection was lost
            try:
                if db_conn.closed:
                    log_stderr("Reconnecting to database...")
                    db_conn = psycopg2.connect(database_url)
            except Exception as reconnect_err:
                log_stderr(f"Database reconnect failed: {str(reconnect_err)}")
            time.sleep(1.0)

if __name__ == "__main__":
    main()

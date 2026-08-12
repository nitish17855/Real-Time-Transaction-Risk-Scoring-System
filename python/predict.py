import sys
import os
import json
import time
import pickle
import math
import pandas as pd
import numpy as np

def log_stderr(msg):
    sys.stderr.write(f"[PYTHON ML] [{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}\n")
    sys.stderr.flush()

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    ml_dir = os.path.abspath(os.path.join(script_dir, "..", "Ml"))
    
    model_path = os.getenv("MODEL_PATH", os.path.join(ml_dir, "risk_model.pkl"))
    metadata_path = os.getenv("METADATA_PATH", os.path.join(ml_dir, "model_metadata.json"))
    threshold_path = os.getenv("THRESHOLD_PATH", os.path.join(ml_dir, "threshold.json"))

    log_stderr(f"Starting ML Predict Daemon Process (PID: {os.getpid()})")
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
    log_stderr(f"Model Startup Validation Successful. Ready for stdin stream. Features ({len(feature_names)}): {feature_names}")

    # Signal Ready to Node.js via stderr
    sys.stderr.write("[PYTHON ML READY]\n")
    sys.stderr.flush()

    # 5. Stdin IPC Stream Loop
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue

        start_time = time.time()

        try:
            payload = json.loads(line)
            request_id = payload.get("requestId")
            features_input = payload.get("features")

            if not request_id:
                raise ValueError("Missing 'requestId' in request payload")

            if not features_input:
                raise ValueError("Missing 'features' in request payload")

            # Construct Feature Row Map
            feature_row = {}
            if isinstance(features_input, dict):
                feature_row = features_input
            elif isinstance(features_input, list):
                if len(features_input) != len(feature_names):
                    raise ValueError(f"Feature list length ({len(features_input)}) does not match expected model feature count ({len(feature_names)})")
                feature_row = {name: val for name, val in zip(feature_names, features_input)}

            # Validate numeric feature values (No NaN, No Infinity, No missing)
            row_data = []
            for fname in feature_names:
                if fname not in feature_row:
                    raise ValueError(f"Missing required feature '{fname}' in payload")
                
                val = feature_row[fname]
                if val is None or not isinstance(val, (int, float)) or math.isnan(val) or math.isinf(val):
                    raise ValueError(f"Invalid numeric value for feature '{fname}': {val}")
                row_data.append(float(val))

            # Run Inference
            df_input = pd.DataFrame([row_data], columns=feature_names)
            probabilities = model.predict_proba(df_input)[0]
            
            # Extract probability of class 1 (Fraud)
            fraud_probability = float(probabilities[1]) if len(probabilities) > 1 else float(probabilities[0])

            # Determine Decision based on Risk Thresholds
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

            response = {
                "requestId": request_id,
                "prediction": prediction,
                "fraud_probability": round(fraud_probability, 4),
                "decision": decision,
                "latency_ms": max(1, latency_ms)
            }

            sys.stdout.write(json.dumps(response) + "\n")
            sys.stdout.flush()

        except Exception as e:
            latency_ms = int((time.time() - start_time) * 1000)
            err_response = {
                "requestId": payload.get("requestId") if isinstance(payload, dict) else "unknown",
                "error": str(e),
                "code": "INFERENCE_ERROR",
                "latency_ms": latency_ms
            }
            sys.stdout.write(json.dumps(err_response) + "\n")
            sys.stdout.flush()
            log_stderr(f"Inference error for request {err_response['requestId']}: {str(e)}")

if __name__ == "__main__":
    main()

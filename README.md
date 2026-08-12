# Real-Time Fraud Detection System

A backend system for processing financial transactions and evaluating them for fraud in real time using machine learning.

The system combines a Node.js backend, PostgreSQL, Kafka, and an XGBoost fraud detection model served through a persistent Python process. It supports transaction processing, risk scoring, fraud rejection/review, audit logging, observability, and concurrent transaction safety.

---

## Overview

The system simulates a transaction-processing backend where every transaction goes through a fraud/risk evaluation pipeline before the account balances are updated.

At a high level:

Frontend
    ↓
Express API
    ↓
Middleware
    ↓
Controllers
    ↓
Services
    ↓
Transaction Validation
    ↓
Fraud Detection
    ↓
Feature Engineering
    ↓
XGBoost Model
    ↓
Risk Decision
    ↓
PostgreSQL Transaction
    ↓
Response

The backend can also integrate Kafka for event-driven transaction processing and streaming.

---

## Key Features

- Real-time transaction processing
- ML-based fraud probability prediction
- XGBoost fraud detection model
- Python ML inference integrated with Node.js
- Persistent Python inference process
- Kafka-based event processing
- PostgreSQL persistence
- Database transactions with automatic rollback
- PostgreSQL `FOR UPDATE` row locking
- Optimistic locking using account versions
- Fraud `APPROVE / REVIEW / REJECT` decisions
- Fraud alerts
- Prediction logging
- JWT authentication
- Request ID propagation
- API latency monitoring
- Request/response audit logging
- Stress testing endpoints
- React frontend for interacting with the system

---

## Architecture

```text
                         ┌─────────────────┐
                         │    Frontend     │
                         │     React      │
                         └────────┬────────┘
                                  │
                                  ▼
                         ┌─────────────────┐
                         │   Express API   │
                         └────────┬────────┘
                                  │
                                  ▼
                         ┌─────────────────┐
                         │   Middleware    │
                         │ Auth / Metrics  │
                         │ Audit / Request │
                         │      ID         │
                         └────────┬────────┘
                                  │
                                  ▼
                         ┌─────────────────┐
                         │   Controllers   │
                         └────────┬────────┘
                                  │
                                  ▼
                         ┌─────────────────┐
                         │    Services     │
                         │ Transaction     │
                         │ Fraud Detection │
                         │ Risk Decision   │
                         └───────┬─┬───────┘
                                 │ │
                    ┌────────────┘ └──────────────┐
                    ▼                             ▼
             ┌─────────────┐               ┌─────────────┐
             │ PostgreSQL  │               │    Kafka    │
             └─────────────┘               └──────┬──────┘
                                                   │
                                                   ▼
                                            Event Processing

                         Fraud Detection Pipeline
                                  │
                                  ▼
                         ┌─────────────────┐
                         │ Feature Engine  │
                         └────────┬────────┘
                                  │
                                  ▼
                         ┌─────────────────┐
                         │ Python ML       │
                         │ Bridge          │
                         └────────┬────────┘
                                  │ stdin/stdout
                                  ▼
                         ┌─────────────────┐
                         │ XGBoost Model   │
                         └────────┬────────┘
                                  │
                                  ▼
                         Fraud Probability
                                  │
                                  ▼
                         Risk Decision Engine
                         ┌────────┼────────┐
                         ▼        ▼        ▼
                      APPROVE   REVIEW   REJECT 

```
 Transaction Processing Flow

A transaction such as:

POST /api/v1/transactions/transfer

passes through the following stages:

A request ID is assigned.
Request latency monitoring starts.
The request is captured for audit logging.
The JWT is verified.
The controller validates the request body.
The transaction service performs business validation.
Sender and receiver accounts are loaded.
A pending transaction is created.
A PostgreSQL transaction begins.
Account rows are locked using SELECT ... FOR UPDATE.
The balance is checked again after locking.
Transaction features are generated.
The ML model calculates fraud probability.
The Risk Decision Engine determines APPROVE, REVIEW, or REJECT.
The transaction is either rejected or the balances are updated.
Prediction logs and fraud alerts are persisted.
The database transaction commits or rolls back.
The API response is returned.
Latency and audit information are recorded.
Fraud Detection Pipeline

The ML portion is separated from the Node.js application.
```
Transaction Data
      ↓
FeatureEngine
      ↓
11-dimensional feature vector
      ↓
PythonMLBridge
      ↓
Persistent Python Process
      ↓
predict.py
      ↓
XGBoost
      ↓
fraud_probability
      ↓
RiskDecisionEngine
      ↓
APPROVE / REVIEW / REJECT
```

Feature engineering is performed in the Node.js application while model inference is handled by Python.

The Python process communicates with Node.js through JSON lines over stdin/stdout, avoiding the overhead of starting a new Python process for every prediction.

Risk Decision

The ML model produces a fraud probability.

The Risk Decision Engine converts that probability into an application-level decision:

                 Fraud Probability
                        │
                        ▼
              ┌──────────────────┐
              │ Risk Decision     │
              │ Engine            │
              └────────┬─────────┘
                       │
          ┌────────────┼────────────┐
          ▼            ▼            ▼
       APPROVE       REVIEW       REJECT




A rejected transaction is prevented from completing and generates a fraud alert.

Transactions requiring review can continue while generating an alert for further investigation.

Database Safety

Financial transactions require more than simple CRUD operations.

PostgreSQL Transactions

Balance changes are executed inside a database transaction.

If an error occurs, the database transaction is rolled back so partial balance updates do not remain.

Row Locking

Account rows are locked using:

SELECT * FROM accounts
WHERE id = $1
FOR UPDATE;

This prevents concurrent transactions from modifying the same account simultaneously and helps prevent double-spending race conditions.

Optimistic Locking

Accounts also maintain a version value.

Balance updates verify the expected version before modifying the row.

If another transaction changed the account first, the version no longer matches and a conflict is raised.

Error Handling

The backend uses a structured application error hierarchy.

Examples include:

ValidationError
AuthenticationError
AuthorizationError
AccountNotFoundError
InsufficientBalanceError
FraudRejectedError
PredictionTimeoutError
PythonProcessCrashError
MetadataMismatchError
ModelLoadError
InvalidFeatureError
VersionConflictError
DatabaseRollbackError
InternalServerError

Errors contain machine-readable information such as:

error code
title
HTTP status
details

This allows the frontend and API consumers to handle different failure conditions programmatically.
```
Backend Structure
Backend/
├── src/
│   ├── config/
│   │   ├── db.js
│   │   ├── env.js
│   │   └── logger.js
│   │
│   ├── controllers/
│   │   ├── AccountController.js
│   │   ├── AuthController.js
│   │   ├── ConfigController.js
│   │   ├── HealthController.js
│   │   ├── StressTestController.js
│   │   └── TransactionController.js
│   │
│   ├── middleware/
│   │   ├── auditMiddleware.js
│   │   ├── authMiddleware.js
│   │   ├── errorHandler.js
│   │   ├── metricsMiddleware.js
│   │   ├── requestIdMiddleware.js
│   │   └── validateRequest.js
│   │
│   ├── repositories/
│   │   ├── AccountRepository.js
│   │   ├── FraudAlertRepository.js
│   │   ├── PredictionLogRepository.js
│   │   ├── TransactionRepository.js
│   │   └── UserRepository.js
│   │
│   ├── routes/
│   │   ├── accountRoutes.js
│   │   ├── authRoutes.js
│   │   ├── configRoutes.js
│   │   ├── stressTestRoutes.js
│   │   └── transactionRoutes.js
│   │
│   ├── services/
│   │   ├── AccountService.js
│   │   ├── AuthService.js
│   │   ├── FraudDetectionService.js
│   │   ├── KafkaService.js
│   │   ├── PythonMLBridge.js
│   │   ├── RiskDecisionEngine.js
│   │   ├── StressTestService.js
│   │   └── TransactionService.js
│   │
│   ├── utils/
│   │   ├── errors.js
│   │   ├── featureEngine.js
│   │   ├── jwt.js
│   │   ├── modelValidator.js
│   │   └── password.js
│   │
│   ├── validators/
│   │   ├── TransactionValidator.js
│   │   ├── accountValidator.js
│   │   ├── authValidator.js
│   │   └── transactionOperationsValidator.js
│   │
│   └── db/
│       └── schema.js
│
├── tests/
├── Dockerfile
├── docker-compose.yml
└── package.json
ML
Ml/
├── model_metadata.json
├── risk_model.pkl
└── threshold.json
```
The trained XGBoost model is loaded by the Python inference layer.

Model metadata is used to validate that the serving pipeline is compatible with the trained model.

The threshold configuration is used by the risk decision process.

Python Inference
python/
├── predict.py
└── predict_kafka.py

predict.py handles model inference for the direct Node.js → Python path.

The Node.js backend maintains a persistent Python process rather than spawning a new process for every prediction.

This keeps the model loaded in memory and avoids repeated model startup overhead.

Kafka

Kafka provides an event-driven processing path for the system.

The backend contains a dedicated KafkaService responsible for Kafka-related functionality.

The system supports switching between direct processing and Kafka-based processing through pipeline configuration.

Conceptually:
```
Direct Mode

Node.js
   ↓
Python ML
   ↓
Result


Kafka Mode

Node.js
   ↓
Kafka Producer
   ↓
Kafka
   ↓
Consumer
   ↓
Processing
   ↓
ML / Result
```
Kafka events can also be streamed to the frontend using Server-Sent Events.

Observability

The backend contains several observability mechanisms.

Request IDs

Each request receives a unique ID which can be propagated through logs and processing.

Metrics

Request execution time is measured and recorded when the response finishes.

Audit Logging

The system records important request/response information for traceability and auditing.

Sensitive fields such as passwords are masked before being recorded.

Prediction Logs

Each ML prediction can be stored for later analysis and auditing.

Fraud Alerts

Transactions requiring investigation generate fraud alerts.

Testing

The backend contains tests covering areas including:
```
tests/
├── e2eSystem.test.js
├── featureEngine.test.js
├── modelValidator.test.js
├── module8Observability.test.js
├── pythonMLBridge.test.js
└── transactionEngine.test.js

```

The test suite covers transaction processing, feature engineering, model validation, observability, Python integration, and the transaction engine.
```
Tech Stack
Backend
Node.js
Express
JavaScript
Drizzle ORM
PostgreSQL
Zod
JWT
Machine Learning
Python
XGBoost
Pickle model serving
Messaging
Apache Kafka
Frontend
React
Vite
Tailwind CSS
Infrastructure
Docker
Docker Compose
```
Running the Project
1. Clone the repository
git clone <repository-url>
cd <repository-name>
2. Configure environment variables

Create the backend environment file:

cp Backend/.env.example Backend/.env

Configure the required database, authentication, Kafka, and application settings.

3. Start infrastructure
docker compose up -d

Depending on your local setup, PostgreSQL and Kafka can be started through Docker Compose.

4. Install backend dependencies
cd Backend
npm install
5. Start the backend
npm run dev
6. Start the frontend
cd frontend
npm install
npm run dev

The exact commands may depend on the scripts configured in package.json.

Design Decisions
Persistent Python Process

The Python ML process remains alive so the model does not need to be loaded for every request.

JSON-Line IPC

Node.js communicates with Python through stdin/stdout using JSON lines.

This keeps the inference boundary lightweight without introducing another HTTP service.

PostgreSQL Row Locks

FOR UPDATE is used to protect account balances during concurrent transactions.

Optimistic Locking

Account versions provide another layer of protection against conflicting updates.

Pending Transaction State

Transactions are created as pending before final processing, providing a record of attempted operations even when processing fails.

Separation of ML and Application Logic

Feature engineering, model inference, and business-level risk decisions are separated:

Feature Engine
      ↓
ML Model
      ↓
Risk Decision Engine

This keeps the ML model from directly deciding how the banking application should mutate state.

Project Goal

This project was built to explore how a machine-learning fraud detection model can be integrated into a transaction-processing backend while still addressing real backend engineering concerns such as:

concurrency
database consistency
authentication
asynchronous processing
model serving
error handling
observability
auditability
event-driven architecture

The focus is not simply on predicting fraud, but on integrating the prediction into a transaction system safely.

Future Improvements

Potential improvements include:

Production-grade Kafka deployment
Horizontal scaling of ML inference
Model versioning
Dedicated ML inference service
Kafka consumer scaling and partition management
Distributed tracing
Prometheus/Grafana monitoring
CI/CD pipeline
Containerized frontend and ML services
Improved fraud model evaluation and retraining pipeline

A few claims above are directly supported by the project material—for example, the 11-feature inference path, persistent Python process, JSON-line IPC, row locking, optimistic locking, and pending transaction design. :contentReference[oaicite:2]{index=2}

**One thing I'd change before putting this on GitHub:** don't blindly copy the entire README as-is. Your re

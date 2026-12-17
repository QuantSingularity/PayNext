FROM python:3.11-slim
WORKDIR /app

COPY fraud-detection-service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY ml-common/ ./ml-common/
COPY fraud-detection-service/ ./fraud-detection-service/

WORKDIR /app/fraud-detection-service
RUN mkdir -p models

# Train during the build unless a model was already copied in from the host
RUN test -f models/fraud_model.joblib \
    || { (cd ../ml-common && python data_generator.py) \
    && python fraud_detection_model.py; }

EXPOSE 9001
CMD ["uvicorn", "fraud_detection_api:app", "--host", "0.0.0.0", "--port", "9001"]

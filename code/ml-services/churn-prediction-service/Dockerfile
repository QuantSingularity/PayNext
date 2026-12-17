FROM python:3.11-slim
WORKDIR /app

# LightGBM needs the OpenMP runtime, which the slim image does not include
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY churn-prediction-service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY ml-common/ ./ml-common/
COPY churn-prediction-service/ ./churn-prediction-service/

WORKDIR /app/churn-prediction-service
# Train during the build unless a model was already copied in from the host
RUN test -f churn_model.joblib || python churn_prediction_model.py

EXPOSE 9003
CMD ["uvicorn", "churn_prediction_api:app", "--host", "0.0.0.0", "--port", "9003"]

FROM python:3.11-slim
WORKDIR /app

COPY recommendation-service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY ml-common/ ./ml-common/
COPY recommendation-service/ ./recommendation-service/

WORKDIR /app/recommendation-service
# Train during the build unless a model was already copied in from the host
RUN test -f recommendation_kmeans_model.joblib \
    || { (cd ../ml-common && python data_generator.py) \
    && python recommendation_model.py; }

EXPOSE 9004
CMD ["uvicorn", "recommendation_api:app", "--host", "0.0.0.0", "--port", "9004"]

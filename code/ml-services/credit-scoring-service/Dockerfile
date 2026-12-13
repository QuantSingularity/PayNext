FROM python:3.11-slim
WORKDIR /app

COPY credit-scoring-service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY ml-common/ ./ml-common/
COPY credit-scoring-service/ ./credit-scoring-service/

WORKDIR /app/credit-scoring-service
# Train during the build unless a model was already copied in from the host
RUN test -f credit_scoring_model.joblib \
    || { (cd ../ml-common && python data_generator.py) \
    && python credit_scoring_model.py; }

EXPOSE 9006
CMD ["uvicorn", "credit_scoring_api:app", "--host", "0.0.0.0", "--port", "9006"]

package com.fintech.apigateway.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.cloud.gateway.route.builder.GatewayFilterSpec;
import org.springframework.cloud.gateway.route.builder.RouteLocatorBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Explicit gateway routes that expose a single, consistent public API contract under the /api
 * prefix and forward to the backend services discovered via Eureka.
 *
 * <p>Incoming public path rewritten to forwarded to /api/users/** -> /users/** -> user-service
 * /api/payments/** -> /payments/** -> payment-service /api/notifications/** -> /notifications/** ->
 * notification-service
 *
 * <p>/api/ml/{service}/** -> the matching Python ML service (static URL, not via Eureka)
 *
 * <p>The RewritePath replacement uses a named capture group, which is why these routes are defined
 * in Java rather than in properties or YAML: there the ${segment} replacement collides with
 * Spring's own ${...} property placeholder resolution.
 */
@Configuration
public class GatewayRoutesConfig {

  @Value("${ml.fraud.url:http://localhost:9001}")
  private String fraudUrl;

  @Value("${ml.anomaly.url:http://localhost:9002}")
  private String anomalyUrl;

  @Value("${ml.churn.url:http://localhost:9003}")
  private String churnUrl;

  @Value("${ml.recommendation.url:http://localhost:9004}")
  private String recommendationUrl;

  @Value("${ml.categorization.url:http://localhost:9005}")
  private String categorizationUrl;

  @Value("${ml.credit-scoring.url:http://localhost:9006}")
  private String creditScoringUrl;

  @Value("${ml.analytics.url:http://localhost:9007}")
  private String analyticsUrl;

  @Bean
  public RouteLocator paynextRoutes(RouteLocatorBuilder builder) {
    return builder
        .routes()
        .route(
            "user-service",
            r ->
                r.path("/api/users/**")
                    .filters(f -> f.rewritePath("/api/(?<segment>.*)", "/${segment}"))
                    .uri("lb://user-service"))
        .route(
            "payment-service",
            r ->
                r.path("/api/payments/**")
                    .filters(f -> f.rewritePath("/api/(?<segment>.*)", "/${segment}"))
                    .uri("lb://payment-service"))
        .route(
            "notification-service",
            r ->
                r.path("/api/notifications/**")
                    .filters(f -> f.rewritePath("/api/(?<segment>.*)", "/${segment}"))
                    .uri("lb://notification-service"))
        // Fraud analyze and score are deliberately not routed: they are internal to the
        // payment-service. Access rules for /api/ml/** are in SecurityConfig.
        .route(
            "ml-fraud-health",
            r ->
                r.path("/api/ml/fraud/health")
                    .filters(f -> mlFilters(f, "/api/ml/fraud/(?<segment>.*)", "/${segment}"))
                    .uri(fraudUrl))
        .route(
            "ml-fraud-admin",
            r ->
                r.path(
                        "/api/ml/fraud/stats",
                        "/api/ml/fraud/high-risk",
                        "/api/ml/fraud/user/**",
                        "/api/ml/fraud/review/**",
                        "/api/ml/fraud/retrain")
                    .filters(
                        f ->
                            mlFilters(
                                f,
                                "/api/ml/fraud/(?<segment>.*)",
                                "/api/fraud-detection/${segment}"))
                    .uri(fraudUrl))
        .route(
            "ml-anomaly",
            r ->
                r.path("/api/ml/anomaly/**")
                    .filters(f -> mlFilters(f, "/api/ml/anomaly/(?<segment>.*)", "/${segment}"))
                    .uri(anomalyUrl))
        .route(
            "ml-churn",
            r ->
                r.path("/api/ml/churn/**")
                    .filters(f -> mlFilters(f, "/api/ml/churn/(?<segment>.*)", "/${segment}"))
                    .uri(churnUrl))
        .route(
            "ml-recommendation",
            r ->
                r.path("/api/ml/recommendation/**")
                    .filters(
                        f -> mlFilters(f, "/api/ml/recommendation/(?<segment>.*)", "/${segment}"))
                    .uri(recommendationUrl))
        .route(
            "ml-categorization",
            r ->
                r.path("/api/ml/categorization/**")
                    .filters(
                        f -> mlFilters(f, "/api/ml/categorization/(?<segment>.*)", "/${segment}"))
                    .uri(categorizationUrl))
        .route(
            "ml-credit-scoring",
            r ->
                r.path("/api/ml/credit-scoring/**")
                    .filters(
                        f -> mlFilters(f, "/api/ml/credit-scoring/(?<segment>.*)", "/${segment}"))
                    .uri(creditScoringUrl))
        .route(
            "ml-analytics",
            r ->
                r.path("/api/ml/analytics/**")
                    .filters(f -> mlFilters(f, "/api/ml/analytics/(?<segment>.*)", "/${segment}"))
                    .uri(analyticsUrl))
        .build();
  }

  private static GatewayFilterSpec mlFilters(GatewayFilterSpec f, String from, String to) {
    // The ML services set their own CORS headers and have no use for the user's token.
    return f.rewritePath(from, to)
        .removeRequestHeader("Authorization")
        .dedupeResponseHeader(
            "Access-Control-Allow-Origin Access-Control-Allow-Credentials", "RETAIN_FIRST");
  }
}

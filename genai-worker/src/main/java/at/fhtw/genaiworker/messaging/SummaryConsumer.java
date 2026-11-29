package at.fhtw.genaiworker.messaging;

import at.fhtw.genaiworker.genai.GenAiException;
import at.fhtw.genaiworker.genai.SummaryService;
import com.rabbitmq.client.amqp.Connection;
import com.rabbitmq.client.amqp.Consumer;
import com.rabbitmq.client.amqp.Publisher;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Component
public class SummaryConsumer {

    private static final Logger log =
            LoggerFactory.getLogger(SummaryConsumer.class);

    private final Connection connection;
    private final ObjectMapper objectMapper;
    private final SummaryService summaryService;
    private final Publisher failedJobPublisher;
    private Consumer consumer;

    public SummaryConsumer(
            Connection connection,
            ObjectMapper objectMapper,
            SummaryService summaryService,
            @Qualifier("failedJobPublisher") Publisher failedJobPublisher) {

        this.connection = connection;
        this.objectMapper = objectMapper;
        this.summaryService = summaryService;
        this.failedJobPublisher = failedJobPublisher;
    }

    @PostConstruct
    void start() {
        consumer = connection.consumerBuilder()
                .queue(RabbitConfig.SUMMARY_QUEUE)
                .messageHandler((context, message) -> {
                    try {
                        IndexDocumentMessage job =
                                objectMapper.readValue(
                                        message.body(),
                                        IndexDocumentMessage.class
                                );

                        if (job == null
                                || job.documentId() == null
                                || job.textObjectKey() == null
                                || job.textObjectKey().isBlank()) {

                            throw new IllegalArgumentException(
                                    "Summary job requires documentId and textObjectKey"
                            );
                        }

                        summaryService.process(job);

                        log.info("Summary job done: documentId={}", job.documentId());
                        context.accept();

                    } catch (GenAiException e) {
                        log.error("Summary job failed: {}", e.getMessage(), e);

                        if (e.isRetryLater()) {
                            context.requeue();
                        } else {
                            forwardFailure(context, message.body());
                        }

                    } catch (Exception e) {
                        log.error("Summary job failed; forwarding to failure queue", e);

                        forwardFailure(context, message.body());
                    }
                })
                .build();

        log.info("Summary consumer listening: queue={}", RabbitConfig.SUMMARY_QUEUE);
    }

    private void forwardFailure(Consumer.Context context, byte[] body) {
        try {
            failedJobPublisher.publish(
                    failedJobPublisher.message(body),
                    confirmation -> {
                        if (confirmation.status() == Publisher.Status.ACCEPTED) {
                            log.warn(
                                    "Index job retained in queue={}",
                                    RabbitConfig.SUMMARY_FAILED_QUEUE
                            );

                            context.accept();
                        } else {
                            log.error(
                                    "Failure queue rejected message: status={}",
                                    confirmation.status()
                            );

                            context.requeue();
                        }
                    }
            );
        } catch (Exception e) {
            log.error("Could not forward failed summary job", e);
            context.requeue();
        }
    }

    @PreDestroy
    void stop() {
        if (consumer != null) {
            consumer.close();
        }
    }
}
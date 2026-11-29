package at.fhtw.genaiworker;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class GenAiWorkerApplication {

    private static final Logger log =
            LoggerFactory.getLogger(GenAiWorkerApplication.class);

    public static void main(String[] args) {
        SpringApplication.run(GenAiWorkerApplication.class, args);
    }

    @Bean
    ApplicationRunner startupLog() {
        return args -> log.info(
                "Standalone GenAi application started"
        );
    }
}
package com.ridesync.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.Executor;

@Configuration
@EnableAsync
public class AsyncConfig {

    /**
     * Dedicated thread pool for the safety engine.
     * Safety checks must never block the location broadcast pipeline.
     */
    @Bean(name = "safetyThreadPool")
    public Executor safetyThreadPool() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(2);
        executor.setMaxPoolSize(4);
        executor.setQueueCapacity(100);
        executor.setThreadNamePrefix("safety-");
        executor.initialize();
        return executor;
    }

    /**
     * Thread pool for async Redis writes in the location pipeline.
     * Fire-and-forget semantics — location broadcast should not wait for Redis.
     */
    @Bean(name = "locationWriteExecutor")
    public Executor locationWriteExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(2);
        executor.setMaxPoolSize(8);
        executor.setQueueCapacity(500);
        executor.setThreadNamePrefix("loc-write-");
        executor.initialize();
        return executor;
    }
}

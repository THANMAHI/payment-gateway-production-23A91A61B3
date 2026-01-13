package com.gateway.api.services;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;

@Service
public class RedisQueueService {

    @Autowired
    private RedisTemplate<String, Object> redisTemplate;

    // We will use these queue names
    public static final String PAYMENT_QUEUE = "jobs:process_payment";
    public static final String REFUND_QUEUE = "jobs:process_refund";
    public static final String WEBHOOK_QUEUE = "jobs:send_webhook";

    public void enqueuePayment(String paymentId) {
        // Just push the ID string to the list
        redisTemplate.opsForList().rightPush(PAYMENT_QUEUE, paymentId);
    }

    public void enqueueRefund(String refundId) {
        redisTemplate.opsForList().rightPush(REFUND_QUEUE, refundId);
    }
    
    public void enqueueWebhook(String merchantId, String event, Object payload) {
        Map<String, Object> jobData = new HashMap<>();
        jobData.put("merchantId", merchantId);
        jobData.put("event", event);
        jobData.put("payload", payload);
        jobData.put("attempts", 0);
        
        redisTemplate.opsForList().rightPush(WEBHOOK_QUEUE, jobData);
    }
}
package com.gateway.workers;

import com.gateway.api.models.Payment;
import com.gateway.api.repositories.PaymentRepository;
import com.gateway.api.services.RedisQueueService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Profile;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.Random;
import java.util.concurrent.TimeUnit;

@Component
@Profile("worker") // Only runs in the worker container
public class PaymentWorker {

    @Autowired
    private RedisTemplate<String, Object> redisTemplate;

    @Autowired
    private PaymentRepository paymentRepository;
    
    @Autowired
    private RedisQueueService queueService;

    // Poll Redis every 100ms
    @Scheduled(fixedDelay = 100)
    public void processPaymentJobs() {
        // 1. Pop job from queue
        Object paymentIdObj = redisTemplate.opsForList().leftPop(RedisQueueService.PAYMENT_QUEUE);
        
        if (paymentIdObj != null) {
            String paymentId = (String) paymentIdObj;
            System.out.println("Processing Payment: " + paymentId);
            
            try {
                // 2. Fetch Payment
                Payment payment = paymentRepository.findById(paymentId).orElse(null);
                if (payment == null) return;

                // 3. Simulate Bank Delay (5-10 seconds)
                int delay = 5000 + new Random().nextInt(5000);
                Thread.sleep(delay);

                // 4. Determine Outcome (90% success)
                boolean success = new Random().nextDouble() < 0.90;

                // 5. Update DB
                if (success) {
                    payment.setStatus("success");
                } else {
                    payment.setStatus("failed");
                    payment.setErrorCode("BANK_DECLINE");
                }
                paymentRepository.save(payment);
                
                System.out.println("Payment " + paymentId + " finished: " + payment.getStatus());
                
                // 6. Trigger Webhook (We will implement this next)
                // queueService.enqueueWebhook(payment.getMerchantId().toString(), "payment." + payment.getStatus(), payment);

            } catch (Exception e) {
                e.printStackTrace();
            }
        }
    }
}
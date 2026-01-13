package com.gateway.api.controllers;

import com.gateway.api.models.Payment;
import com.gateway.api.models.Merchant;
import com.gateway.api.services.RedisQueueService;
import com.gateway.api.repositories.PaymentRepository; // We will create this repo next
import com.gateway.api.repositories.MerchantRepository; // And this one

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/payments")
public class PaymentController {

    @Autowired
    private PaymentRepository paymentRepository;

    @Autowired
    private MerchantRepository merchantRepository;

    @Autowired
    private RedisQueueService queueService;

    @PostMapping
    public ResponseEntity<?> createPayment(
            @RequestHeader("X-Api-Key") String apiKey,
            @RequestBody Map<String, Object> request) {

        // 1. Authenticate Merchant (Simplified for brevity)
        Merchant merchant = merchantRepository.findByApiKey(apiKey);
        if (merchant == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid API Key"));
        }

        // 2. Validate Request
        if (!request.containsKey("amount") || !request.containsKey("currency")) {
            return ResponseEntity.badRequest().body(Map.of("error", "Missing amount or currency"));
        }

        // 3. Create Payment Record (Pending)
        Payment payment = new Payment();
        payment.setId("pay_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16));
        payment.setMerchantId(merchant.getId());
        payment.setAmount(Long.parseLong(request.get("amount").toString()));
        payment.setCurrency((String) request.get("currency"));
        payment.setOrderId((String) request.get("order_id"));
        payment.setMethod((String) request.get("method"));
        payment.setVpa((String) request.get("vpa"));
        payment.setStatus("pending"); // <--- Crucial: Status is PENDING
        
        paymentRepository.save(payment);

        // 4. Enqueue Job (The Async Magic)
        queueService.enqueuePayment(payment.getId());

        // 5. Return Response Immediately
        return ResponseEntity.status(HttpStatus.CREATED).body(payment);
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<?> getPayment(@PathVariable String id) {
        return paymentRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
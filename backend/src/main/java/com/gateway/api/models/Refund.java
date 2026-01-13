package com.gateway.api.models;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Entity
@Table(name = "refunds")
public class Refund {
    @Id
    private String id; // Format: rfnd_...

    @Column(name = "payment_id")
    private String paymentId;

    @Column(name = "merchant_id")
    private UUID merchantId;

    private Long amount;
    private String reason;
    private String status; // pending, processed

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "processed_at")
    private LocalDateTime processedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (status == null) status = "pending";
    }
}
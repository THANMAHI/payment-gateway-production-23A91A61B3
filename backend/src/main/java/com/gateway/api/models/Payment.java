package com.gateway.api.models;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;
import java.util.UUID; // <--- This was missing!

@Data
@Entity
@Table(name = "payments")
public class Payment {
    @Id
    private String id; // Format: pay_...

    @Column(name = "merchant_id")
    private UUID merchantId;
    
    @Column(name = "order_id")
    private String orderId;

    private Long amount;
    private String currency;
    private String method;
    private String status; // pending, success, failed
    
    @Column(columnDefinition = "boolean default false")
    private Boolean captured = false;

    private String vpa; // For UPI
    
    @Column(name = "error_code")
    private String errorCode;
    
    @Column(name = "error_description")
    private String errorDescription;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
    
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
    }
}
package com.gateway.api.repositories;
import com.gateway.api.models.Payment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface PaymentRepository extends JpaRepository<Payment, String> {
}
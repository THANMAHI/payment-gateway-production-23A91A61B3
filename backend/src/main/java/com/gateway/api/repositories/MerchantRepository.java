package com.gateway.api.repositories;
import com.gateway.api.models.Merchant;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface MerchantRepository extends JpaRepository<Merchant, UUID> {
    Merchant findByApiKey(String apiKey);
}
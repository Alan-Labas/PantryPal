package com.example.PantryPal.db.repository;

import com.example.PantryPal.db.entity.ZiviloEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ZiviloRepository extends JpaRepository<ZiviloEntity, String> {
    Optional<ZiviloEntity> findFirstByImeIgnoreCase(String ime);
    Optional<ZiviloEntity> findFirstByCrtnaKoda(String crtnaKoda);
}

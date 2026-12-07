package com.example.PantryPal.db.repository;

import com.example.PantryPal.db.entity.PrehranskiIzdelekEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PrehranskiIzdelekRepository extends JpaRepository<PrehranskiIzdelekEntity, String> {
    List<PrehranskiIzdelekEntity> findAllByOrderByPridobljenoObDesc();
}

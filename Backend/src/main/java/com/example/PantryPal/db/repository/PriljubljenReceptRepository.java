package com.example.PantryPal.db.repository;

import com.example.PantryPal.db.entity.PriljubljenReceptEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PriljubljenReceptRepository extends JpaRepository<PriljubljenReceptEntity, Long> {
    List<PriljubljenReceptEntity> findAllByOrderByShranjenoObDesc();
}

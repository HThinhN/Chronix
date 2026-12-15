package com.chronix.backend.storage.repository;

import com.chronix.backend.storage.entity.StorageTransaction;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StorageTransactionRepository extends JpaRepository<StorageTransaction, Long> {
}

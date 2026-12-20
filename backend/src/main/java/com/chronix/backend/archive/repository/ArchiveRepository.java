package com.chronix.backend.archive.repository;

import com.chronix.backend.archive.entity.Archive;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ArchiveRepository extends JpaRepository<Archive, Long> {
    java.util.Optional<Archive> findByAccountId(long accountId);
}

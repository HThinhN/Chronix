package com.chronix.backend.account.repository;

import com.chronix.backend.account.entity.Account;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AccountRepository extends JpaRepository<Account, Long> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    java.util.Optional<Account> findOneById(long id);

    // Delete dependent rows in foreign-key order inside the account's write transaction.
    @Modifying(flushAutomatically = true)
    @Query(value = "DELETE FROM storage_transactions WHERE account_id = :id", nativeQuery = true)
    void deleteStorageHistory(@Param("id") long id);

    // The existing study_dates -> tickets foreign key cascades ticket deletion.
    @Modifying
    @Query(value = """
            DELETE FROM study_dates
            WHERE archive_id IN (SELECT id FROM archives WHERE account_id = :id)
               OR week_id IN (SELECT id FROM challenge_weeks WHERE account_id = :id)
            """, nativeQuery = true)
    void deleteStudyDates(@Param("id") long id);

    @Modifying
    @Query(value = "DELETE FROM archives WHERE account_id = :id", nativeQuery = true)
    void deleteArchive(@Param("id") long id);

    @Modifying
    @Query(value = "DELETE FROM challenge_weeks WHERE account_id = :id", nativeQuery = true)
    void deleteWeeks(@Param("id") long id);
}

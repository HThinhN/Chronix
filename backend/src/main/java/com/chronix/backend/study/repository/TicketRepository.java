package com.chronix.backend.study.repository;

import com.chronix.backend.study.entity.Ticket;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TicketRepository extends JpaRepository<Ticket, Long> {
}

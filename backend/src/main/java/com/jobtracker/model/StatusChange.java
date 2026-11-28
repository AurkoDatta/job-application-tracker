package com.jobtracker.model;

import java.time.Instant;

/**
 * One entry in a card's status history, embedded in {@link Application}.
 *
 * @param columnId   the column the card moved into
 * @param columnName snapshot of that column's name at the time of the move; never re-read from {@code columns}
 * @param changedAt  server time of the move, millisecond precision
 * @param backfilled {@code true} only for the synthesized first entry of a card created before history existed
 */
public record StatusChange(String columnId, String columnName, Instant changedAt, boolean backfilled) {
}

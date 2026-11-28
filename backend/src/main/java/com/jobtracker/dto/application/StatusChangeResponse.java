package com.jobtracker.dto.application;

import java.time.Instant;

/**
 * One status-history entry in an {@link ApplicationResponse}.
 *
 * @param columnId   the column the card moved into; may point to a since-deleted column
 * @param columnName the column's name at the time of the move, or {@code null} for a backfilled entry whose column no longer exists
 * @param changedAt  when the card entered that column
 * @param backfilled whether this entry was synthesized for a card created before history existed
 */
public record StatusChangeResponse(String columnId, String columnName, Instant changedAt, boolean backfilled) {
}

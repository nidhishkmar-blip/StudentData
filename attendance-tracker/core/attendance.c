#include <stdio.h>
#include <math.h>
#include "attendance.h"

AttendanceResult calculate_attendance(Subject s) {
    AttendanceResult r = {0};

    if (s.credits <= 0) s.credits = 1;
    if (s.remaining_weeks < 0) s.remaining_weeks = 0;
    if (s.target_pct < 0.0) s.target_pct = 0.0;
    if (s.target_pct > 100.0) s.target_pct = 100.0;

    double P = s.target_pct / 100.0;

    if (s.held > 0) {
        r.current_pct = ((double)s.attended / s.held) * 100.0;
    } else {
        r.current_pct = 0.0;
    }

    // 1. Immediate Status
    if (s.held == 0) {
        r.is_safe = 1;
        r.classes_needed = 0;
        r.classes_skippable = 0;
        r.weeks_impact = 0.0;
    } else if (r.current_pct + 1e-9 < s.target_pct) {
        r.is_safe = 0;
        if (P >= 1.0) {
            r.classes_needed = -1; // Impossible to reach 100% once a class is missed
            r.weeks_impact = 0.0;
        } else {
            int needed = (int)ceil((P * s.held - s.attended) / (1.0 - P) - 1e-9);
            r.classes_needed = (needed < 0) ? 0 : needed;
            r.weeks_impact = (double)r.classes_needed / s.credits;
        }
    } else {
        r.is_safe = 1;
        if (P <= 0.0) {
            r.classes_skippable = 9999;
        } else {
            int skip = (int)floor((s.attended - P * s.held) / P + 1e-9);
            r.classes_skippable = (skip < 0) ? 0 : skip;
        }
        r.weeks_impact = (double)r.classes_skippable / s.credits;
    }

    // 2. Semester-End Projection (Mon-Fri => credits classes per week)
    r.remaining_classes = s.credits * s.remaining_weeks;
    int total_end_classes = s.held + r.remaining_classes;

    if (total_end_classes > 0) {
        r.min_required_total = (int)ceil(P * total_end_classes - 1e-9);
        r.must_attend_remaining = r.min_required_total - s.attended;
        r.max_possible_pct = ((double)(s.attended + r.remaining_classes) / total_end_classes) * 100.0;
    } else {
        r.min_required_total = 0;
        r.must_attend_remaining = 0;
        r.max_possible_pct = 0.0;
    }

    if (r.must_attend_remaining > r.remaining_classes) {
        r.sem_possible = 0;
        r.can_skip_remaining = 0;
    } else {
        r.sem_possible = 1;
        if (r.must_attend_remaining < 0) r.must_attend_remaining = 0;
        r.can_skip_remaining = r.remaining_classes - r.must_attend_remaining;
    }

    return r;
}

void print_report(Subject s, AttendanceResult r) {
    printf("\n========================================\n");
    printf("Subject: %s (%d Credits = %d classes/week, Mon-Fri)\n", s.name, s.credits, s.credits);
    printf("Current: %d / %d (%.2f%%) | Target: %.2f%%\n", s.attended, s.held, r.current_pct, s.target_pct);
    printf("----------------------------------------\n");

    if (!r.is_safe) {
        if (r.classes_needed == -1) {
            printf("[SHORTAGE] Cannot reach 100%% after missing a class.\n");
        } else {
            printf("[SHORTAGE] Attend next %d classes (~%.1f weeks).\n", r.classes_needed, r.weeks_impact);
        }
    } else {
        printf("[SAFE] You can skip %d consecutive classes (~%.1f weeks).\n", r.classes_skippable, r.weeks_impact);
    }

    printf("\n[SEMESTER PROJECTION (%d weeks = %d classes left)]\n", s.remaining_weeks, r.remaining_classes);
    if (!r.sem_possible) {
        printf("WARNING: Impossible to reach %.2f%%. Max possible: %.2f%%.\n", s.target_pct, r.max_possible_pct);
    } else {
        printf("Must attend: %d | Can skip: %d over remaining semester.\n",
               r.must_attend_remaining, r.can_skip_remaining);
    }
    printf("========================================\n");
}

static void print_escaped_json_str(const char *str) {
    putchar('"');
    for (int i = 0; str[i] != '\0'; i++) {
        if (str[i] == '"' || str[i] == '\\') putchar('\\');
        if (str[i] == '\n' || str[i] == '\r') continue;
        putchar(str[i]);
    }
    putchar('"');
}

void print_json(Subject s, AttendanceResult r) {
    printf("{");
    printf("\"name\":"); print_escaped_json_str(s.name); printf(",");
    printf("\"credits\":%d,", s.credits);
    printf("\"attended\":%d,", s.attended);
    printf("\"held\":%d,", s.held);
    printf("\"remaining_weeks\":%d,", s.remaining_weeks);
    printf("\"target_pct\":%.2f,", s.target_pct);
    printf("\"current_pct\":%.2f,", r.current_pct);
    printf("\"is_safe\":%ss,", r.is_safe ? "true" : "false");
    printf("\"classes_needed\":%d,", r.classes_needed);
    printf("\"classes_skippable\":%d,", r.classes_skippable);
    printf("\"weeks_impact\":%.2f,", r.weeks_impact);
    printf("\"remaining_classes\":%d,", r.remaining_classes);
    printf("\"must_attend_remaining\":%d,", r.must_attend_remaining);
    printf("\"can_skip_remaining\":%d,", r.can_skip_remaining);
    printf("\"sem_possible\":%s,", r.sem_possible ? "true" : "false");
    printf("\"max_possible_pct\":%.2f", r.max_possible_pct);
    printf("}\n");
}
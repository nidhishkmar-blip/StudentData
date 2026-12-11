#ifndef ATTENDANCE_H
#define ATTENDANCE_H

typedef struct {
    char name[64];
    int credits;          // Classes per week (Mon-Fri; Sat & Sun are holidays)
    int attended;         // Classes attended so far
    int held;             // Total classes held so far
    int remaining_weeks;  // Weeks left in the semester
    double target_pct;    // Minimum required % (e.g., 75.0)
} Subject;

typedef struct {
    double current_pct;
    int is_safe;                    // 1 = safe, 0 = shortage
    int classes_needed;             // Consecutive classes to attend (-1 if impossible)
    int classes_skippable;          // Consecutive classes safe to skip
    double weeks_impact;            // Weeks equivalent based on credits

    int remaining_classes;          // credits * remaining_weeks
    int min_required_total;         // Minimum total attended needed by semester end
    int must_attend_remaining;      // Out of remaining classes
    int can_skip_remaining;         // Out of remaining classes
    int sem_possible;               // 1 = possible to hit target, 0 = impossible
    double max_possible_pct;        // Max % achievable if all remaining attended
} AttendanceResult;

AttendanceResult calculate_attendance(Subject s);
void print_report(Subject s, AttendanceResult r);
void print_json(Subject s, AttendanceResult r);

#endif
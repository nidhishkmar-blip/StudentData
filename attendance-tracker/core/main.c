#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "attendance.h"

int main(int argc, char *argv[]) {
    Subject s;

    // Mode 1: Called by Web Server (--json name credits attended held remaining_weeks target_pct)
    if (argc == 8 && strcmp(argv[1], "--json") == 0) {
        snprintf(s.name, sizeof(s.name), "%s", argv[2]);
        s.credits = atoi(argv[3]);
        s.attended = atoi(argv[4]);
        s.held = atoi(argv[5]);
        s.remaining_weeks = atoi(argv[6]);
        s.target_pct = atof(argv[7]);

        AttendanceResult res = calculate_attendance(s);
        print_json(s, res);
        return 0;
    }

    // Mode 2: Interactive Terminal Mode
    printf("Enter subject name (single word): ");
    scanf("%63s", s.name);

    printf("Enter credits (classes per week, Mon-Fri): ");
    scanf("%d", &s.credits);

    printf("Enter classes attended so far: ");
    scanf("%d", &s.attended);

    printf("Enter total classes held so far: ");
    scanf("%d", &s.held);

    printf("Enter remaining weeks in semester: ");
    scanf("%d", &s.remaining_weeks);

    printf("Enter minimum required percentage (e.g., 75): ");
    scanf("%lf", &s.target_pct);

    AttendanceResult res = calculate_attendance(s);
    print_report(s, res);

    return 0;
}
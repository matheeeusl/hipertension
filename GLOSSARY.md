# Health Tracker

A personal tool for recording health readings and following them over time.

## Language

**Reading**:
One recorded result at a specific time, with optional notes. A blood pressure reading has two values, systolic and diastolic.
_Avoid_: Measure, measurement, record

**Measurement type**:
What a reading tracks: blood pressure, weight or temperature.
_Avoid_: Metric, category, kind

**Guest reading**:
A reading taken without signing in, kept only in that browser tab until it is moved to an account.
_Avoid_: Local reading, session reading

**Category**:
The label that says where a blood pressure or temperature reading falls, such as Normal or Fever. High blood pressure categories follow the ACC/AHA guideline; low ones are the app's own. Weight has none.
_Avoid_: Status, level, classification

**Gap**:
A run of whole calendar days without a reading, between two readings, that is long enough to point out: 2 days for blood pressure, 7 for weight or temperature. The days since the latest reading are its age, not a gap.
_Avoid_: Missed streak, missing data

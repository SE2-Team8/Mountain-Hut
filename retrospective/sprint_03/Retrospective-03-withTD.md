RETROSPECTIVE 03 (Team 08)
=====================================

- [process measures](#process-measures)
- [quality measures](#quality-measures)
- [general assessment](#assessment)

## PROCESS MEASURES 

### Macro statistics

- Number of stories committed vs done : 2 vs 2
- Total points committed vs done : 14 vs 14
- Nr of hours planned vs spent (as a team) : 85h 15m vs 78h 40m

### Definition of Done for a User Story:
 
- Unit Tests passing
- Integration Tests passing
- Code review completed
- Code present on VCS
- End-to-End Tests performed
- Endpoints documented (server)

### Detailed statistics

| Story  | # Tasks | Points | Hours est. | Hours actual |
|--------|---------|--------|------------|--------------|
| _#0_   |   8     |    -   |   18h 40m  |    18h 35m   |
| MH-07  |   31    |   13   |   61h 15m  |    56h 35m   |
| MH-08  |   7     |   1    |   3h 20m   |     3h 30m   |
   

- Estimated Hours per task <span style="color:red">per person</span>:
  - average = 1h 27m
  - standard deviation = 39m
- Actual Hours per task <span style="color:red">per person</span>:
	- average = 1h 18m
	- standard deviation = 40m
- Total task estimation error ratio `sum(total hours estimation) / sum(total hours spent) -1`: 

0.08

- Relative task estimation error ratio `sum(abs(hours estimation for task / hours spent for task -1)) / (number of tasks)`:

0.34

  
## QUALITY MEASURES 

- Unit Testing:
  - Total hours estimated: 9h 30m
  - Total hours spent: 9h 10m
  - Nr of automated unit test cases: 531
  - Coverage (server): 
    - Statements: 96%
    - Branch: 90%
    - Functions: 98%
    - Lines: 96%
- Integration testing:
  - Total hours estimated: 11h
  - Total hours spent: 9h
- E2E testing:
  - Total hours estimated: 1h 10m
  - Total hours spent: 1h
- Code review: 
  - Total hours estimated: 4h 25m 
  - Total hours spent: 4h 5m
- Technical Debt management:
  - Strategy adopted (summary) 
    The strategy we defined to solve the issues in the project has three layers:
      1) We picked first the issues with higher severity (high > medium > low).
      2) For issues within the same severity, we prioritized them based on the importance of the features in our project (reliability > security > maintainability).
      3) For issues within the same feature, we solved them based on their estimation time (higher estimation time = higher priority)
  - Total hours estimated at sprint planning: 1h
  - Total hours spent: 1h 15m
  


## ASSESSMENT

- What caused your errors in estimation (if any)?

  * The available story point scale lacked sufficient resolution to accurately reflect differences in task complexity. For instance, we assigned 13 points to Story 7 because it felt larger than an 8, even though its actual effort was closer to a 10.
  * Stories were estimated without a deep technical analysis. Later, during the functionality design phase, we identified simpler implementation solutions than what had been assumed during sprint planning.

- What lessons did you learn (both positive and negative) in this sprint?

  * Decomposing large user stories into smaller functionalities with tasks and subtasks makes the work more manageable and easier to track.
  * Defining API endpoints before starting the actual implementation streamlines development and reduces integration issues.
  * Setting internal deadlines for user stories helps distribute the workload evenly and prevents pressure at the end of the sprint
  * Inconsistencies between initial task definitions and the actual functionality can cause confusion during development and should be avoided through better alignment

- Which improvement goals set in the previous retrospective were you able to achieve? 

  * "We would like to better handle the workload throughout the two weeks of sprint by setting internal deadlines for user stories completion"
  * "We would like to improve coordination by making all team members partecipate to the feature definition meetings, especially for "big" features"
  * "We would like to have a more focused planning phase, specifically we want to keep the order create/assign/estimate for each task, but we want to take into account the available work times of the team and also avoid creating many tasks that will not be possible to complete within the time budget"
  
- Which ones you were not able to achieve? Why?

  None

- Improvement goals for the next sprint and how to achieve them (technical tasks, team coordination, etc.)

  * We would like to reduce inconsistencies between task definitions and the actual functionality by performing a quick alignment check between task descriptions and the functional design before starting implementation
  * We would like to speed up the verification phase and reduce the time spent in "To Verify" by splitting code reviews into smaller parts and conducting them immediately after each functionality is completed and tested

- One thing you are proud of as a Team!!

  * We are proud of how we managed our time and coordination throughout the sprint; by setting and respecting internal deadlines and holding an effective, team-wide functionality design meeting, we kept the workload balanced and avoided last-minute pressure.
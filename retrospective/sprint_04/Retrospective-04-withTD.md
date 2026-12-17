RETROSPECTIVE 04 (Team 08)
=====================================

- [process measures](#process-measures)
- [quality measures](#quality-measures)
- [software process measures](#software-process-measurement)
- [general assessment](#assessment)


## PROCESS MEASURES 

### Macro statistics

- Number of stories committed vs done : 6 vs 6
- Total points committed vs done : 15 vs 15
- Nr of hours planned vs spent : 80h vs 77h 25m

### Definition of Done
 
- Unit Tests passing
- Integration Tests passing
- Code review completed
- Code present on VCS
- End-to-End Tests performed
- Endpoints documented (server)

### Detailed statistics

| Story  | # Tasks | Points | Hours est. | Hours actual |
|--------|---------|--------|------------|--------------|
| _#0_   |   10    |    -   |   26h 45m  |   23h 45m    |
| MH-09  |   10    |    5   |   16h 45m  |   18h 55m    |
| MH-10  |    8    |    3   |    9h 45m  |   10h 35m    |
| MH-20  |    8    |    3   |   12h 30m  |   12h 10m    |
| MH-11  |    2    |    1   |       45m  |       40m    |
| MH-21  |    7    |    2   |    8h      |    6h 50m    |
| MH-22  |    8    |    1   |    5h 30m  |    4h 30m    |
   

- Hours per task <span style="color:red">per person</span> 
  - Average : 1h
  - Standard Deviation : 37m
- Actual Hours per task <span style="color:red">per person</span>:
	- Average : 1h 
	- Standard deviation : 43m
- Total task estimation error ratio: `sum of total hours estimation / sum of total hours spent -1`:
0.03

- Relative task estimation error ratio `sum(abs(hours estimation for task / hours spent for task -1)) / (number of tasks)`:
0.17
  
## QUALITY MEASURES 

- Unit Testing:
  - Total hours estimated: 5h 30m
  - Total hours spent: 5h 25m
  - Nr of automated unit test cases : 281

- Integration testing:
  - Total hours estimated: 5h 50m
  - Total hours spent: 5h 45m
  - Nr of automated integration test cases : 442

- Coverage:
  - Statements: 97%
  - Branch: 92%
  - Functions: 98%
  - Lines: 97%

- E2E testing:
  - Total hours estimated: 2h 45m
  - Total hours spent: 2h 35m

- Code review: 
  - Total hours estimated: 7h
  - Total hours spent: 6h 40m

- Technical Debt management:
  - Strategy adopted (summary) 
    The strategy we defined to solve the issues in the project has three layers:
      1) We picked first the issues with higher severity (high > medium > low).
      2) For issues within the same severity, we prioritized them based on the importance of the features in our project (reliability > security > maintainability).
      3) For issues within the same feature, we solved them based on their estimation time (higher estimation time = higher priority)
	If no issues from sonarqube were left, we focused on reducing code duplication and improving the architecture of the project

## SOFTWARE PROCESS MEASUREMENT

### Predictability
Goal: Analyse our sprint process for the purpose of knowning the predictability, from the viewpoint of the team and product owner, in the context of an 8-week project.

- Velocity: 
  - Sprint 1: 15
  - Sprint 2: 9
  - Sprint 3: 14
  - Sprint 4: 15
  - Average: 13.25

- Commitment Reliability (`sum(story points done) / sum(story points committed at start)`):
  - Sprint 1: 0.83
  - Sprint 2: 1
  - Sprint 3: 1
  - Sprint 4: 1
  - Average: 0.96

### Flow
Goal: Analyse our sprint process for the purpose of knowning how smoothly work moves, from the viewpoint of the team and product owner, in the context of an 8-week project.

- Cycle Time (in days):
  - Sprint 1:
    - 85% : 5.3
    - median : 2.0
  - Sprint 2:
    - 85% : 2.5
    - median : 1.1
  - Sprint 3:
    - 85% : 5.1
    - median : 1.4
  - Sprint 4:
    - 85% : 3.1
    - median : 0.9
  Total Cycle Time (median of all tasks): 1.23 
  Total Cycle Time (percentile of all tasks): 3.99

- Lead Time (in days):
  - Sprint 1:
    - 85% : 11.0
    - median : 10.1
  - Sprint 2:
    - 85% : 12.2
    - median : 11.2
  - Sprint 3:
    - 85% : 12.2
    - median : 7.9
  - Sprint 4:
    - 85% : 12.0
    - median : 9.1
  Total Lead Time (median of all tasks): 9.8
  Total Lead Time (percentile of all tasks): 12.1
  
Lead time is calculated from the start of each sprint, and it lasts more or less the whole sprint.
Both Lead Time and Cycle Time are not computed for uncategorized tasks.

### Effort and Estimation
Goal: Analyse our sprint process for the purpose of knowning how useful are the estimates, from the viewpoint of the team, in the context of an 8-week project.

- MMRE, mean magnitude of relative error: 
 - Sprint 1: 0.27
 - Sprint 2: 0.25
 - Sprint 3: 0.34
 - Sprint 4: 0.17
 - Total: 0.25

### Quality
Goal: Analyse our sprint process for the purpose of knowning the quality of the delivered product, from the viewpoint of the team and product owner, in the context of an 8-week project.

- Rework Effort:
  - Sprint 1: 0
  - Sprint 2: 0.02
  - Sprint 3: 0.01
  - Sprint 4: 0.01

The tasks considered are MH-138 MH-165 MH-220

## ASSESSMENT

- What caused your errors in estimation (if any)?

  * **We underestimated two stories (MH-09 and MH-10) because we gave them fewer story points than their real complexity.**
    The story point scale has no value for 4 or 6-7, so we had to round. MH-09 felt like a 6-7. We chose 5 because 8 would have been too much. MH-10 felt like a 4. We chose 3 because 5 would have been too much. Then we planned the time using previous stories with the same points (for example, a 5-point story took about 16 person-hours before). Since the real complexity was higher, MH-09 took about 2 hours more than planned and MH-10 about 50 minutes more.
  * **We reserved too much time for the "testing update" task.**
    In previous sprints, each new story affected existing tests and implementations, and we had to spend time fixing them. Since this sprint had 6 stories, we expected a much bigger impact and created a dedicated task estimated at 5 hours, but only 2.5 hours were needed. It was a precaution, but it created an error in the opposite direction (overestimation).

- What lessons did you learn (both positive and negative) in this sprint?

  * **Defining the OpenAPI contract before starting the implementation allows the team to work in parallel.**
    In the first two sprints, one person implemented the backend while the others had to wait, and we updated the OpenAPI file only at the end, just to complete the documentation. From the third sprint, we hold a functionality design meeting before starting each story and we finalize the OpenAPI file as a contract between the team members. Now everyone only needs to respect the contract, so the dependencies between tasks are much lower and the waiting time is reduced.

- Which improvement goals set in the previous retrospective were you able to achieve?

  * **We achieved all the improvement goals of the previous sprint.**
    * We reduced the inconsistencies between task definitions and the actual functionality, by doing a quick alignment check before starting the implementation.
    * We sped up the verification phase, by splitting code reviews into smaller parts and doing them right after each functionality was completed and tested.

- Which ones you were not able to achieve? Why?

  None

- Improvement goals for the next sprint and how to achieve them (technical tasks, team coordination, etc.)

  * **We want to estimate frontend tasks more accurately.**
    Backend tasks are mostly about logic, so they are easier to estimate. Frontend tasks include UI/UX choices, and we lose time deciding how to implement them in a way that is also visually appealing. To improve, during the functionality design meeting we will create more detailed wireframes and check the different user flows, so that most UI decisions are already made before we estimate the frontend tasks.

- One thing you are proud of as a Team!!

  * **We respected all our internal deadlines while working on tasks in parallel.**
    In addition to the sprint deadline, we set intermediate deadlines for groups of user stories. We met them correctly and kept the work parallelized, even with 6 stories in this sprint, compared to 2 in the previous one.
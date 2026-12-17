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
- Nr of hours planned vs spent (as a team) : -----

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
| _#0_   |   10    |    -   |            |              |
| MH-09  |   10    |    5   |            |              |
| MH-10  |    8    |    3   |            |              |
| MH-20  |    8    |    3   |            |              |
| MH-11  |    2    |    1   |            |              |
| MH-21  |    7    |    2   |            |              |
| MH-22  |    8    |    1   |            |              |
   

> place technical tasks corresponding to story `#0` and leave out story points (not applicable in this case)

- Hours per task <span style="color:red">per person</span> (average, standard deviation)
- Total task estimation error ratio: sum of total hours estimation / sum of total hours spent -1

  
## QUALITY MEASURES 

- Unit Testing:
  - Total hours estimated: 5h 30m
  - Total hours spent
  - Nr of automated unit test cases 
  - Coverage (if available)
- Integration testing:
  - Total hours estimated: 5h 49m
  - Total hours spent
- E2E testing:
  - Total hours estimated: 2h 45m
  - Total hours spent
- Code review: 
  - Total hours estimated: 7h
  - Total hours spent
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
- Commitment Reliability:


### Flow
Goal: Analyse our sprint process for the purpose of knowning how smoothly work moves, from the viewpoint of the team and product owner, in the context of an 8-week project.

- Cycle Time:
- Lead Time:
- Average CT:

### Effort and Estimation
Goal: Analyse our sprint process for the purpose of knowning how useful are the estimates, from the viewpoint of the team, in the context of an 8-week project.

- MMRE, mean magnitude of relative error: 

### Quality
Goal: Analyse our sprint process for the purpose of knowning the quality of the delivered product, from the viewpoint of the team and product owner, in the context of an 8-week project.

- Rework Effort:

## ASSESSMENT

- What caused your errors in estimation (if any)?

  * **We underestimated two stories because we kept their time consistent with previous stories instead of following their real complexity.**
    Two user stories felt like a 6-7 in complexity: clearly more than a 5, but an 8 would have meant overestimating. We assigned 5 points and, to stay consistent with the previous sprints (where a 5-point story took about 16 person-hours), we planned the same amount of time. In practice, one story took about 2 hours more than planned and the other about 50 minutes more.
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
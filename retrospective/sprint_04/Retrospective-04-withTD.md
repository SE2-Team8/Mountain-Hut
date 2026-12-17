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

- What lessons did you learn (both positive and negative) in this sprint?

- Which improvement goals set in the previous retrospective were you able to achieve? 
  
- Which ones you were not able to achieve? Why?

- Improvement goals for the next sprint and how to achieve them (technical tasks, team coordination, etc.)

> Propose one or two

- One thing you are proud of as a Team!!
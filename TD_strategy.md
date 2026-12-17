# Technical debt

## Code quality check

Since the SonarCloud analysis showed that there were not many issues along the entire project and they would not have taken much time to solve them, we decided to create an horizontal task and assign it to one member only.

## Strategy

The strategy we defined to solve the issues in the project has three layers:

1) We picked first the issues with higher severity (high > medium > low).

2) For issues within the same severity, we prioritized them based on the importance of the features in our project (reliability > security > maintainability).

3) For issues within the same feature, we solved them based on their estimation time (higher estimation time = higher priority)

If no issues were left from the sonarqube dashboard, we focused on the Architecture and Code duplication sections: first we checked for the reported deviations from the intended architecture, then we tried to reduce the code duplication in places where it could hurt maintainability. Finally, some effort was spent in refactoring to better define the boundaries of some modules (and again improve maintainability).

## Issues (from code of sprint 2, addressed during sprint 3)

SonarCloud analysis reported 11 issues: 6 belonging to security, 3 belonging to reliability and 2 belonging both to reliability and maintainability. To list them better, we report them grouped by the file they were into.

* `Dockerfile`: there were two medium security issues, both about the same problem, which was about the missing flag `--ignore-scripts` after every `npm ci`. This was a problem because it didn't block arbitrary installation scripts executed by the packages, leading to a possible compromised package to execute malicious code. The issue was solve simply by adding the flag in both commands.

* `server/database/seeder.js`: there was a medium security issue about passwords of the users being hardcoded in a public file. This obviously represented a security problem and we solved it by setting passwords in a `.env` file, which is private.

* `server/index.js`: there were two security issues, one medium and one low. The medium one was about `express.static` being registered after `express-session`, leading to cookie exposure and cross-site attacks. To solve this we simply move `express.static` before `express-session`. The low one was about the risk of having version information public, and we solved this by disabling the disclosure. 

* `server/tests/helpers/helpers.js`: there was a medium security issue, which was the same of the `seeder.js` file.

* `client/src/pages/availability.jsx`: there was an issue which was medium in reliability and low in maintainability and was about a consistency problem. There was a check `isNan` which is less precise than using `Number.isNan` and it can help on making the code more organized and reducing the risk of name conflicts.

* `client/src/pages/createReservation.jsx`: there was two issues, one being only medium in reliability and the other one being medium in reliability and low in maintainability. The first one was about a promise not catching any possible exception. The second one was the same of the issue in the `availability.jsx` file.

* `client/src/pages/inspectReservation.jsx`: there was a medium reliability issue about a promise not catching any possible exception.

* `client/src/pages/login.jsx`: there was a medium reliability issue about a duplicate field `username`.

We succesfully managed to solve al the issues and pass the quality gate.

## Issues (from code of sprint 3, addressed during sprint 4)

SonarCloud analysis reported no issues.

## Issues (from code of sprint 4, addressed during sprint 4)

SonarCloud analysis reported 2 issues, both belonging to reliability. We report them grouped by the file they were into.

* `client/src/pages/activeHikes.jsx`: a JavaScript promise was not awaited, so the result was ignored (which was the correct behaviour for that part of the code) but it was not explicitly marked as ignored with `void` keyword.

* `client/src/components/ui/slotMenuSelect.jsx`: same as the previous issue.



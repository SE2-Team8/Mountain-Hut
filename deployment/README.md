# Mountain Hut — Docker instructions

The project runs as **one container**: it serves the website and API.

## What the Docker file does

- `compose.yaml` runs an image that is already published on Docker Hub.

### Before you start

1. Install and start Docker Desktop (or start Docker on Linux).
2. Open a terminal in the directory.
3. Make sure the supplied `.env` file is in the same directory as `compose.yaml`.

## Pull and run the image

The app source code and Dockerfile are not needed.

1. Start the app:

   ```sh
   docker compose up -d
   ```
2. Open <http://localhost:8080> in a browser. Check status with `docker compose ps` or view logs with `docker compose logs -f app`.
3. To stop the app while keeping its database, run this command:
   ```sh
   docker compose down
   ```

## Sample data

The sample records below are available for demonstrating the app.

### Sample accounts

| Role | Email | Password |
| --- | --- | --- |
| Warden | `marco.verdi@gmail.com` | `libellula` |
| Employee | `luigi.rossi@libero.it` | `libellula` |
| Hiker | `gio.ilMucia@gmail.com` | `libellula` |
| Hiker | `elena@example.com` | `libellula` |
| Hiker | `sara@example.com` | `libellula` |
| Hiker | `luca@example.com` | `libellula` |
| Hiker | `anna@example.com` | `libellula` |

### Time slots

All times are in UTC.

| Start | End | Total seats | Available seats |
| --- | --- | ---: | ---: |
| March 10, 2027 12:30 | March 10, 2027 14:30 | 34 | 32 |
| March 10, 2027 18:30 | March 10, 2027 19:30 | 30 | 24 |
| March 10, 2027 19:30 | March 10, 2027 21:00 | 30 | 30 |
| March 11, 2027 12:00 | March 11, 2027 14:00 | 34 | 34 |
| March 12, 2027 12:00 | March 12, 2027 14:00 | 30 | 30 |
| March 12, 2027 19:00 | March 12, 2027 21:00 | 34 | 34 |
| March 17, 2027 19:00 | March 17, 2027 21:00 | 30 | 30 |

The seeder also creates a slot on March 3, 2027 from 19:00 to 21:00, but it has no tables and cannot be booked.

### Reservations

The seeder creates two reservations for March 10, 2027 (UTC).

- At 12:30, the warden has reserved 2 seats for GianFranco DelMonte.
- At 18:30, Giovanni Muciaccia has reserved 6 seats.

### Hikes

Sign in as the warden or employee to see the five active hikes. Return times are relative to when the database is first created.

| Hiker | Destination | Expected return at first start |
| --- | --- | --- |
| Giovanni Muciaccia | Chiaretto Lake | 125 minutes overdue |
| Anna Conti | Monviso Lakes Loop | 15 minutes overdue |
| Luca Romano | Pian del Re | In 2 minutes |
| Sara Costa | Buco di Viso | In 90 minutes |
| Elena Bianchi | Viso Mozzo | In 150 minutes |
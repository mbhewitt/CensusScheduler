// Stands in for `mysql --batch -N` against the test database, so a test can run
// etl/census_activity_digest.sh without a mysql client (#625).
import mysql from "mysql2/promise";

let sql = "";
for await (const chunk of process.stdin) sql += chunk;
const db = await mysql.createConnection({
  database: process.env.TEST_MYSQL_DATABASE,
  dateStrings: true,
  host: process.env.TEST_MYSQL_HOST,
  password: process.env.TEST_MYSQL_PASSWORD,
  port: Number(process.env.TEST_MYSQL_PORT ?? 3306),
  user: process.env.TEST_MYSQL_USER,
});
const [rows] = await db.query({ rowsAsArray: true, sql });
for (const row of rows) console.log(row.map((v) => v ?? "NULL").join("\t"));
await db.end();

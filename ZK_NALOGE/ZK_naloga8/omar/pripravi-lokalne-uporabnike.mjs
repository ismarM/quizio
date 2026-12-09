import pg from "../../../testing/functional_testing/node_modules/pg/lib/index.js";

process.loadEnvFile(new URL("../../../testing/functional_testing/omar/.env", import.meta.url));

// Firebase računa sta bila pripravljena pri Nalogi 5. V sveži bazi
// ustvarimo samo pripadajoča lokalna zapisa in nastavimo vlogo ter jezik.
const accounts = [
  [process.env.ADMIN_EMAIL ?? "omar.n5.admin@example.com", true, "Omar N5 Admin"],
  [process.env.USER_A_EMAIL ?? "omar.n5.usera@example.com", false, "Omar N5 User A"],
];
const database = new pg.Client({
  connectionString: "postgres://postgres:postgres@127.0.0.1:5432/appdb",
});
await database.connect();
try {
  for (const account of accounts) {
    await database.query(
      `INSERT INTO quizio."User" (email, is_admin, displayname, language, theme)
       VALUES ($1, $2, $3, 0, 0)
       ON CONFLICT (email) DO UPDATE SET
         is_admin = EXCLUDED.is_admin, displayname = EXCLUDED.displayname, language = 0`,
      account,
    );
  }
  console.log("Lokalna zapisa testnih uporabnikov sta pripravljena.");
} finally {
  await database.end();
}

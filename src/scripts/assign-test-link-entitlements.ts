import "dotenv/config";
import postgres from "postgres";

const EXPECTED_OWNER_EMAIL = "francesco_biagini@hotmail.it";
const SOURCE_REF = "ninjaurl-link-entitlement-matrix-v1";
const LINK_IDS = Array.from(
    { length: 28 },
    (_, index) => `demo-ninjaurl-proplus-${String(index + 1).padStart(2, "0")}`,
);
const CAPABILITY_CODES = ["link.qr.customize", "link.deeplink"] as const;

type CapabilityCode = (typeof CAPABILITY_CODES)[number];

type ExistingEntitlement = {
    id: string;
    link_id: string;
    capability_id: string;
    source_type: string;
    source_ref: string | null;
    revoked_at: Date | null;
    unexpired: boolean;
};

function requiredEnv(name: string): string {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`${name} is required.`);
    return value;
}

function buildMatrix(): Map<string, CapabilityCode[]> {
    const matrix = new Map<string, CapabilityCode[]>();

    for (let index = 1; index <= 7; index += 1) {
        matrix.set(LINK_IDS[index - 1], ["link.qr.customize"]);
    }
    for (let index = 8; index <= 14; index += 1) {
        matrix.set(LINK_IDS[index - 1], ["link.deeplink"]);
    }
    for (let index = 15; index <= 21; index += 1) {
        matrix.set(LINK_IDS[index - 1], [...CAPABILITY_CODES]);
    }
    for (let index = 22; index <= 28; index += 1) {
        matrix.set(LINK_IDS[index - 1], []);
    }

    return matrix;
}

async function main(): Promise<void> {
    if (requiredEnv("CONFIRM_TEST_DATABASE") !== "YES_I_CONFIRM_TEST_DATABASE") {
        throw new Error(
            "Refusing to modify the database: explicit test-database confirmation is missing.",
        );
    }

    const ownerUserId = requiredEnv("LINK_OWNER_USER_ID");
    const ownerEmail = requiredEnv("LINK_OWNER_EMAIL").toLowerCase();
    if (ownerEmail !== EXPECTED_OWNER_EMAIL) {
        throw new Error(`LINK_OWNER_EMAIL must be ${EXPECTED_OWNER_EMAIL}.`);
    }

    const expiryDays = Number(requiredEnv("TEST_ENTITLEMENT_EXPIRES_IN_DAYS"));
    if (!Number.isInteger(expiryDays) || expiryDays < 1 || expiryDays > 30) {
        throw new Error("TEST_ENTITLEMENT_EXPIRES_IN_DAYS must be an integer between 1 and 30.");
    }

    const databaseUrl = requiredEnv("DATABASE_URL");
    const sql = postgres(databaseUrl, {
        ssl: "require",
        connect_timeout: 15,
        max: 1,
    });

    try {
        const database = await sql`SELECT current_database() AS name`;
        console.log(`Connected database: ${database[0]?.name ?? "unknown"}`);
        console.log("Preparing the 28-link QR / Deeplink entitlement test matrix...");

        const result = await sql.begin(async (tx) => {
            await tx`SELECT pg_advisory_xact_lock(hashtext('ninjaurl:test-link-entitlement-matrix:v1'))`;

            const owners = await tx`
                SELECT id, email
                FROM users
                WHERE id = ${ownerUserId}::uuid
                FOR UPDATE
            `;
            if (owners.length !== 1) {
                throw new Error("The supplied link owner was not found; no changes were committed.");
            }
            if (String(owners[0].email ?? "").toLowerCase() !== EXPECTED_OWNER_EMAIL) {
                throw new Error(
                    `The supplied user ID does not belong to ${EXPECTED_OWNER_EMAIL}; no changes were committed.`,
                );
            }

            const links = await tx`
                SELECT id, user_id
                FROM links
                WHERE id = ANY(${sql.array(LINK_IDS)}::varchar[])
                FOR UPDATE
            `;
            if (links.length !== LINK_IDS.length) {
                const found = new Set(links.map((link) => String(link.id)));
                const missing = LINK_IDS.filter((id) => !found.has(id));
                throw new Error(
                    `Expected all 28 demo link IDs. Missing: ${missing.join(", ") || "unknown"}. No changes were committed.`,
                );
            }

            const foreignLinks = links.filter(
                (link) => String(link.user_id) !== ownerUserId,
            );
            if (foreignLinks.length > 0) {
                throw new Error(
                    `Some demo links do not belong to the supplied owner: ${foreignLinks.map((link) => String(link.id)).join(", ")}. No changes were committed.`,
                );
            }

            const capabilities = await tx`
                SELECT capability.id, capability.code
                FROM capabilities AS capability
                JOIN products AS product ON product.id = capability.product_id
                WHERE product.code = 'ninjaurl'
                  AND capability.scope = 'link_entitlement'
                  AND capability.released = true
                  AND capability.code = ANY(${sql.array([...CAPABILITY_CODES])}::varchar[])
                FOR SHARE OF capability
            `;
            const capabilityIds = new Map<string, string>(
                capabilities.map((capability) => [
                    String(capability.code),
                    String(capability.id),
                ]),
            );
            for (const code of CAPABILITY_CODES) {
                if (!capabilityIds.has(code)) {
                    throw new Error(
                        `Released NinjaURL capability '${code}' was not found; no changes were committed.`,
                    );
                }
            }

            const existing = (await tx`
                SELECT
                    id,
                    link_id,
                    capability_id,
                    source_type,
                    source_ref,
                    revoked_at,
                    (expires_at IS NULL OR expires_at > now()) AS unexpired
                FROM link_entitlements
                WHERE link_id = ANY(${sql.array(LINK_IDS)}::varchar[])
                  AND capability_id = ANY(${sql.array([...capabilityIds.values()])}::uuid[])
                FOR UPDATE
            `) as ExistingEntitlement[];

            const existingByPair = new Map<string, ExistingEntitlement[]>();
            for (const row of existing) {
                const key = `${row.link_id}:${row.capability_id}`;
                const rows = existingByPair.get(key) ?? [];
                rows.push(row);
                existingByPair.set(key, rows);
            }

            const matrix = buildMatrix();
            const grants: Array<{ linkId: string; code: CapabilityCode }> = [];
            let alreadyApplied = 0;

            for (const [linkId, codes] of matrix) {
                for (const code of CAPABILITY_CODES) {
                    const capabilityId = capabilityIds.get(code)!;
                    const rows = existingByPair.get(`${linkId}:${capabilityId}`) ?? [];
                    const shouldGrant = codes.includes(code);

                    if (!shouldGrant) {
                        if (rows.length > 0) {
                            throw new Error(
                                `Negative-control link '${linkId}' already has '${code}'. Refusing to alter existing data.`,
                            );
                        }
                        continue;
                    }

                    if (rows.length === 0) {
                        grants.push({ linkId, code });
                        continue;
                    }

                    if (
                        rows.length === 1 &&
                        rows[0].source_type === "admin_grant" &&
                        rows[0].source_ref === SOURCE_REF &&
                        rows[0].revoked_at === null &&
                        rows[0].unexpired
                    ) {
                        alreadyApplied += 1;
                        continue;
                    }

                    throw new Error(
                        `Link '${linkId}' already has a conflicting '${code}' entitlement. Refusing to overwrite or duplicate it.`,
                    );
                }
            }

            for (const grant of grants) {
                const capabilityId = capabilityIds.get(grant.code);
                if (!capabilityId) {
                    throw new Error(
                        `Capability '${grant.code}' disappeared before insert; no changes were committed.`,
                    );
                }

                await tx`
                    INSERT INTO link_entitlements (
                        link_id,
                        capability_id,
                        source_type,
                        source_ref,
                        granted_at,
                        expires_at
                    )
                    VALUES (
                        ${grant.linkId},
                        ${capabilityId}::uuid,
                        'admin_grant',
                        ${SOURCE_REF},
                        now(),
                        now() + (${expiryDays} * interval '1 day')
                    )
                `;
            }

            return {
                inserted: grants.length,
                alreadyApplied,
                qrOnly: 7,
                deeplinkOnly: 7,
                both: 7,
                neither: 7,
                expiryDays,
            };
        });

        console.log("Link entitlement matrix completed successfully.");
        console.log(`Inserted grants: ${result.inserted}`);
        console.log(`Already present and valid: ${result.alreadyApplied}`);
        console.log(
            `Matrix: QR only=${result.qrOnly}, Deeplink only=${result.deeplinkOnly}, both=${result.both}, no entitlement=${result.neither}.`,
        );
        console.log(`New grants expire after ${result.expiryDays} days.`);
        console.log("The two UUID link IDs were intentionally left untouched.");
    } finally {
        await sql.end({ timeout: 5 });
    }
}

main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Test link entitlement assignment failed:", message);
    process.exitCode = 1;
});

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    const utName = 'University of Texas at Austin';
    const utDomains = ['utexas.edu', 'my.utexas.edu'];
    const university = await prisma.university.upsert({
        where: { name: utName },
        update: { domains: utDomains },
        create: { name: utName, domains: utDomains },
    });
    const subforums = [
        { name: 'General Discussion', description: 'Open chat for UT students' },
        { name: 'Event Planning', description: 'Organize and coordinate events' },
        { name: 'Study Groups', description: 'Find or form study groups' },
        { name: 'Campus Life', description: 'Life at UT, tips and experiences' },
        { name: 'Local Adventures', description: 'Explore Austin beyond campus' },
    ];
    for (const sf of subforums) {
        await prisma.subforum.upsert({
            where: { universityId_name: { universityId: university.id, name: sf.name } },
            update: { description: sf.description },
            create: {
                name: sf.name,
                description: sf.description,
                universityId: university.id,
                isOfficial: true,
            },
        });
    }
    console.log(`Seeded ${utName} with ${subforums.length} subforums.`);
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});

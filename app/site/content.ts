import { experiences, profile } from "../data/portfolio";
import { projects as base } from "../data/projects";

/**
 * Content for the redesigned home page.
 * Facts (stacks, titles, dates, links, images) come from app/data/*; the
 * problem/solution wording is a short draft built only from those facts.
 */

export const nav = [
  { id: "home", label: "Home", icon: "home" },
  { id: "demos", label: "Demos", icon: "flask" },
  { id: "work", label: "Work", icon: "briefcase" },
  { id: "journey", label: "Journey", icon: "route" },
  { id: "stack", label: "Stack", icon: "layers" },
  { id: "about", label: "About", icon: "user" },
] as const;

export const heroItems = [
  {
    title: `Hi, I’m ${profile.firstName}`,
    body: "Full stack developer and cloud enthusiast. I ship web products from first commit to production on AWS.",
  },
  {
    title: "I build on the cloud",
    body: "Serverless backends on AWS (Lambda, API Gateway, DynamoDB, Cognito) behind React and Next.js interfaces.",
  },
  {
    title: "Cloud, full stack and DevOps",
    body: "From the interface to the pipeline: I build it, deploy it, and test it before it reaches anyone.",
  },
];

export const statement =
  "I build cloud-native products end to end: serverless AWS backends, React and Next.js interfaces, and the pipelines that ship them.";

export const circles = [
  { name: "ElevenX AI" },
  { name: "Ez Learn", img: "/Ezlearn.jpeg" },
  { name: "Workpunkt" },
  { name: "Springer SoCTA 2025" },
  { name: "Bennett University" },
] as const;

export type Filter = "Cloud" | "Web" | "Mobile" | "Accessibility";
export const filters: ("All" | Filter)[] = ["All", "Cloud", "Web", "Mobile", "Accessibility"];

export type Tone = "client" | "edge" | "compute" | "data" | "notify";
export interface FlowNode {
  id: string;
  label: string;
  sub?: string;
  x: number;
  y: number;
  tone: Tone;
}
export interface Flow {
  nodes: FlowNode[];
  edges: [string, string][];
}

export interface Case {
  slug: string;
  title: string;
  kicker: string;
  year?: string;
  type: string;
  summary: string;
  problem: string;
  solution: string;
  prompt: string;
  filters: Filter[];
  tags: string[];
  image?: string;
  highlights: { title: string; body: string }[];
  features: string[];
  stack: string[];
  flow: Flow;
  github?: string;
  live?: string;
  roadmap?: { title: string; description: string; items: string[] };
}

const b = (slug: string) => base.find((p) => p.slug === slug);
const link = (slug: string) => ({ github: b(slug)?.githubUrl, live: b(slug)?.liveUrl });

export const cases: Case[] = [
  {
    slug: "hostel-desk",
    title: "Hostel Desk. Maintenance, tracked from request to fix.",
    kicker: "Cloud-based hostel management system",
    year: b("hostel-desk")?.year,
    type: "Serverless web app on AWS",
    summary:
      "A serverless hostel maintenance platform: residents raise requests, staff track and resolve them, and everyone is notified as status changes.",
    problem:
      "Hostel maintenance tends to run on scattered messages and paper, so requests get lost and nobody can see what is happening to them.",
    solution:
      "One platform where every request and complaint has an owner and a status, built serverless so it scales without servers to look after.",
    prompt: "Report a broken fan in room 204",
    filters: ["Cloud", "Web"],
    tags: ["Next.js", "AWS Lambda", "DynamoDB", "Cognito"],
    image: b("hostel-desk")?.image,
    highlights: [
      { title: "Serverless by design.", body: "API Gateway and Lambda handle every request, so there are no servers to run." },
      { title: "Sign in with Cognito.", body: "Authentication and user management are handled by AWS Cognito." },
      { title: "Notified as it moves.", body: "SNS sends updates as maintenance requests change status." },
      { title: "Stored and shipped.", body: "S3 holds files, DynamoDB holds the requests, Amplify deploys the app." },
    ],
    features: [
      "Maintenance requests and complaint management",
      "Service tracking with live status",
      "Secure authentication with AWS Cognito",
      "Notifications through Amazon SNS",
      "Cloud storage on Amazon S3",
      "Scalable deployment on AWS Amplify",
    ],
    stack: b("hostel-desk")?.techStack ?? [],
    flow: {
      nodes: [
        { id: "amplify", label: "Amplify", sub: "hosting + CI/CD", x: 90, y: 52, tone: "edge" },
        { id: "client", label: "Next.js", sub: "web app", x: 90, y: 160, tone: "client" },
        { id: "cognito", label: "Cognito", sub: "auth", x: 290, y: 52, tone: "edge" },
        { id: "apigw", label: "API Gateway", sub: "REST", x: 290, y: 160, tone: "edge" },
        { id: "lambda", label: "Lambda", sub: "business logic", x: 490, y: 160, tone: "compute" },
        { id: "dynamo", label: "DynamoDB", sub: "requests", x: 690, y: 52, tone: "data" },
        { id: "s3", label: "S3", sub: "files", x: 690, y: 160, tone: "data" },
        { id: "sns", label: "SNS", sub: "notifications", x: 690, y: 268, tone: "notify" },
      ],
      edges: [
        ["amplify", "client"],
        ["client", "cognito"],
        ["client", "apigw"],
        ["apigw", "lambda"],
        ["lambda", "dynamo"],
        ["lambda", "s3"],
        ["lambda", "sns"],
      ],
    },
    ...link("hostel-desk"),
  },
  {
    slug: "a-healthier-you",
    title: "A Healthier You. A calmer way to track how you feel.",
    kicker: "Android mental wellness and mood tracking app",
    year: b("a-healthier-you")?.year,
    type: "Mobile app (React Native)",
    summary:
      "An Android app for understanding and managing mental well-being: daily mood tracking, guided relaxation, a private journal and trend insights.",
    problem:
      "It is hard to notice patterns in your own mood, and in the moment of stress it is hard to know what to do next.",
    solution:
      "Quick daily check-ins turn into trends and insights, with breathing exercises and mood-based support one tap away.",
    prompt: "How has my mood been this week?",
    filters: ["Mobile"],
    tags: ["React Native", "Expo", "Supabase", "PostgreSQL"],
    image: b("a-healthier-you")?.image,
    highlights: [
      { title: "Check in, then see the pattern.", body: "Mood logs roll up into weekly averages and trend graphs." },
      { title: "Support when it matters.", body: "Guided breathing and 5-4-3-2-1 grounding for stressful moments." },
      { title: "A private journal.", body: "Sentiment tags, search filters and streaks that encourage a habit." },
      { title: "Secure by default.", body: "Supabase auth and Row-Level Security keep each user’s data their own." },
    ],
    features: (b("a-healthier-you")?.features ?? []).map((f) => `${f.title}: ${f.description}`),
    stack: b("a-healthier-you")?.techStack ?? [],
    flow: {
      nodes: [
        { id: "app", label: "React Native", sub: "Expo app", x: 100, y: 160, tone: "client" },
        { id: "auth", label: "Supabase Auth", sub: "sign-in", x: 340, y: 52, tone: "edge" },
        { id: "db", label: "PostgreSQL", sub: "RLS policies", x: 340, y: 160, tone: "data" },
        { id: "push", label: "Expo Notifications", sub: "reminders", x: 340, y: 268, tone: "notify" },
        { id: "insights", label: "Insights", sub: "trends + averages", x: 600, y: 160, tone: "compute" },
      ],
      edges: [
        ["app", "auth"],
        ["app", "db"],
        ["push", "app"],
        ["db", "insights"],
      ],
    },
    roadmap: b("a-healthier-you")?.roadmap,
    ...link("a-healthier-you"),
  },
  {
    slug: "ride-share",
    title: "RideShare. A ride board for one campus.",
    kicker: "College ride-sharing platform",
    year: b("ride-share")?.year,
    type: "Web app",
    summary:
      "A secure, college-exclusive platform where students post rides, find them, and book seats, with real-time data behind it.",
    problem: "Students share rides through group chats, where offers get buried and it is unclear who has a seat.",
    solution:
      "A dedicated board, limited to the college, for posting, discovering and booking rides in one place.",
    prompt: "Find rides leaving this Friday",
    filters: ["Web"],
    tags: ["Next.js", "Supabase", "PostgreSQL", "Tailwind CSS"],
    image: b("ride-share")?.image,
    highlights: [
      { title: "Post a ride.", body: "Drivers publish a trip so others can find it." },
      { title: "Discover and book.", body: "Students browse listings and send booking requests." },
      { title: "College-exclusive.", body: "Built as a secure space for one community." },
      { title: "Responsive everywhere.", body: "Listings, bookings and profiles work across desktop and mobile." },
    ],
    features: [
      "Post, discover and book rides",
      "Booking requests and user profiles",
      "Real-time data management with Supabase",
      "Responsive interfaces across desktop and mobile",
    ],
    stack: b("ride-share")?.techStack ?? [],
    flow: {
      nodes: [
        { id: "web", label: "Next.js", sub: "web app", x: 100, y: 160, tone: "client" },
        { id: "auth", label: "Supabase Auth", sub: "college sign-in", x: 360, y: 52, tone: "edge" },
        { id: "db", label: "PostgreSQL", sub: "rides + bookings", x: 360, y: 160, tone: "data" },
        { id: "rt", label: "Realtime", sub: "live updates", x: 360, y: 268, tone: "notify" },
      ],
      edges: [
        ["web", "auth"],
        ["web", "db"],
        ["db", "rt"],
      ],
    },
    ...link("ride-share"),
  },
  {
    slug: "sunai",
    title: "Sunai. Anything written, made audible.",
    kicker: "Accessibility-focused text, image and PDF to audio",
    type: "Accessibility app",
    summary:
      "An accessibility-focused application that converts text, images and PDFs into audio, so content does not depend on being able to read it.",
    problem: "Text locked in images and PDFs is out of reach for anyone who cannot, or prefers not to, read the screen.",
    solution: "One place to drop in text, an image or a PDF and listen to it.",
    prompt: "Read this PDF aloud",
    filters: ["Accessibility"],
    tags: ["Accessibility", "Text", "Images", "PDF"],
    highlights: [
      { title: "Text to audio.", body: "Paste or type text and hear it." },
      { title: "Images to audio.", body: "Words inside images become speech." },
      { title: "PDFs to audio.", body: "Documents are read out instead of read." },
      { title: "Built for access.", body: "Designed around people who need audio first." },
    ],
    features: ["Convert text to audio", "Convert images to audio", "Convert PDFs to audio", "Accessibility-first design"],
    stack: [],
    flow: {
      nodes: [
        { id: "in", label: "Input", sub: "text · image · PDF", x: 100, y: 160, tone: "client" },
        { id: "read", label: "Extract text", sub: "read the content", x: 310, y: 160, tone: "compute" },
        { id: "say", label: "Speech", sub: "voice it", x: 520, y: 160, tone: "edge" },
        { id: "out", label: "Audio", sub: "listen", x: 710, y: 160, tone: "notify" },
      ],
      edges: [
        ["in", "read"],
        ["read", "say"],
        ["say", "out"],
      ],
    },
  },
];

export interface JourneyItem {
  period: string;
  role: string;
  org: string;
  kind: "work" | "research" | "study";
  points: string[];
  link?: { label: string; href: string };
}

const exp = (company: string) => experiences.find((e) => e.company === company);

export const journey: JourneyItem[] = [
  {
    period: "Nov 2026 – Now",
    role: "Marketing & QA Intern",
    org: "Workpunkt",
    kind: "work",
    points: [
      "Website quality assurance and functional testing",
      "UI testing, identifying bugs and documenting issues",
      "Collaborating with the team on improvements",
      "Marketing responsibilities alongside QA",
    ],
  },
  {
    period: exp("ElevenX AI")?.period.replace(" — ", " – ") ?? "Sep 2025 – May 2026",
    role: "Full Stack Developer",
    org: "ElevenX AI",
    kind: "work",
    points: [
      "Built responsive business web apps with Next.js, React.js and modern frontend tooling",
      "Worked with designers and backend teams on scalable, pixel-perfect, cross-browser interfaces",
      "Improved performance through component-based architecture and integrated REST APIs end to end",
    ],
  },
  {
    period: exp("Ez Learn")?.period.replace(" — ", " – ") ?? "Feb 2025 – Aug 2025",
    role: "Marketing Lead Intern",
    org: "Ez Learn",
    kind: "work",
    points: [
      "Led social media campaigns to grow brand visibility and engagement",
      "Worked with cross-functional teams on marketing strategy and promotions",
      "Analysed metrics to tune content and coordinated creators for consistent messaging",
    ],
  },
  {
    period: "SoCTA 2025",
    role: "Research publication",
    org: "Springer Proceedings",
    kind: "research",
    points: [
      "Co-authored a comparative life cycle assessment of HDDs vs SSDs: energy efficiency and carbon footprint in data-centric workloads",
      "Presented at the 10th International Conference on Soft Computing: Theories and Applications, then published in the Springer proceedings",
    ],
    link: exp("Springer Proceedings")?.attachment
      ? { label: "Read the paper", href: exp("Springer Proceedings")!.attachment!.url }
      : undefined,
  },
  {
    period: "Education",
    role: "Student",
    org: "Bennett University",
    kind: "study",
    points: ["Studying at Bennett University, India"],
  },
];

export interface StackGroup {
  id: string;
  title: string;
  blurb: string;
  items: { name: string; match: string[] }[];
}

const t = (name: string, ...match: string[]) => ({ name, match: match.length ? match : [name.toLowerCase()] });

export const stack: StackGroup[] = [
  {
    id: "cloud",
    title: "Cloud Computing",
    blurb: "Where everything runs.",
    items: [t("AWS", "aws", "lambda", "dynamodb", "cognito", "sns", "s3", "amplify", "api gateway"), t("GCP")],
  },
  {
    id: "aws",
    title: "AWS Services",
    blurb: "The serverless building blocks.",
    items: [
      t("Lambda"),
      t("API Gateway"),
      t("DynamoDB"),
      t("Cognito"),
      t("S3", "s3"),
      t("EC2"),
      t("RDS"),
      t("SNS", "sns"),
      t("Amplify"),
    ],
  },
  {
    id: "frontend",
    title: "Frontend",
    blurb: "What people touch.",
    items: [t("React.js", "react", "next.js"), t("Next.js"), t("React Native")],
  },
  {
    id: "backend",
    title: "Backend",
    blurb: "Logic behind the interface.",
    items: [t("Node.js"), t("Python"), t("Java")],
  },
  {
    id: "data",
    title: "Database",
    blurb: "Where state lives.",
    items: [t("DynamoDB"), t("Supabase"), t("PostgreSQL", "postgres")],
  },
  {
    id: "devops",
    title: "DevOps",
    blurb: "How it ships.",
    items: [t("Git"), t("GitHub"), t("CI/CD", "amplify")],
  },
  {
    id: "qa",
    title: "QA & Testing",
    blurb: "Making sure it works.",
    items: [t("Functional testing", "qa"), t("UI testing", "qa"), t("Bug reporting", "qa")],
  },
];

export const about = {
  photo: "/portrait-hero.jpg",
  heading: "I also care about the part nobody sees: the pipeline, the tests, and the bug you never had to report.",
  paragraphs: [
    `I’m ${profile.firstName}, a full stack developer and cloud enthusiast based in ${profile.location}, studying at ${profile.education}. I build React and Next.js applications on serverless AWS and ship them through CI/CD.`,
    "My path runs through marketing and QA as well as code: leading marketing at Ez Learn, and now testing and documenting a live website at Workpunkt. It is why I care that products work, and that people actually use them.",
    "Away from the keyboard I explore AI, work on personal projects, and plan my next adventure.",
  ],
};

export const contact = {
  email: profile.email,
  resume: profile.resume,
  availability: profile.availability,
  links: [
    { name: "LinkedIn", href: "https://www.linkedin.com/in/sumidson-s-henry-508081322" },
    { name: "GitHub", href: "https://github.com/Sumidson/" },
    { name: "X", href: "https://x.com/sumidsonhenry" },
  ],
};

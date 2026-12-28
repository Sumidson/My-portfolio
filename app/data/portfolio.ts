/**
 * Single source of truth for the home-page copy.
 * Everything here was lifted from the previous portfolio (Hero, About, Skills,
 * Experience, Contact components) — regrouped, not rewritten.
 */

export const profile = {
  name: "Sumidson S Henry",
  firstName: "Sumidson",
  headline: "Full Stack Developer",
  headlineAlt: "Cloud & DevOps Enthusiast",
  /** the three disciplines shown under the name */
  pillars: ["Cloud Computing", "Full Stack Development", "DevOps"],
  intro:
    "I build cloud-native web products: React and Next.js interfaces on serverless AWS, shipped through CI/CD.",
  location: "Noida, India",
  based: "India",
  education: "Bennett University",
  availability: "Currently available for freelance worldwide",
  focus: "Web Development / AWS Cloud / Full-Stack",
  resume: "/Sumidson_Resume.pdf",
  /** headshot used in the About scene */
  photo: "/portrait-about.jpg",
  /** full-length photo used in the hero */
  heroPhoto: "/portrait-hero.jpg",
  email: "sumidsonshenry@gmail.com",
  phone: "+91 9761987576",
  phoneHref: "tel:+919761987576",
};

/** Verbatim from the previous About section. */
export const aboutText =
  "Hey! I'm Sumidson, a Frontend Developer at ElevenX who enjoys bringing ideas to life through code. I specialize in building responsive web applications with React, Next.js, and TypeScript while leveraging AWS cloud services to create scalable backend solutions. Previously, as a Marketing Lead Intern at EZ Learn, I combined technical and strategic skills to drive user engagement. I love solving real-world problems, learning new technologies, and crafting experiences that are simple, fast, and intuitive. When I'm not coding, you'll probably find me exploring AI, working on personal projects, or planning my next adventure.";

export const aboutHeading = {
  before: "I build digital products that people",
  accent: "love",
  after: "to use",
};

export const stats = [
  { label: "Years Experience", value: "2+" },
  { label: "Projects Completed", value: "10+" },
  { label: "Happy Clients", value: "5+" },
];

export interface SkillCategory {
  id: string;
  title: string;
  /** short mono tag shown on the 3D plate */
  tag: string;
  items: string[];
}

/**
 * The six requested categories, populated only from technologies that already
 * appear in the old Skills / Services / Projects content.
 */
export const skillCategories: SkillCategory[] = [
  {
    id: "frontend",
    title: "Frontend Development",
    tag: "FRONTEND",
    items: ["React", "Next.js", "React Native", "HTML5", "CSS3", "Tailwind CSS", "Bootstrap", "Figma", "UI/UX Design"],
  },
  {
    id: "backend",
    title: "Backend Development",
    tag: "BACKEND",
    items: ["Node.js", "Express.js", "REST APIs", "Postman", "Supabase"],
  },
  {
    id: "cloud",
    title: "Cloud Computing",
    tag: "CLOUD",
    items: ["AWS Lambda", "API Gateway", "AWS Cognito", "Amazon S3", "Amazon SNS", "AWS Amplify"],
  },
  {
    id: "devops",
    title: "DevOps",
    tag: "DEVOPS",
    items: ["Git", "GitHub", "Vercel", "CI/CD · Amplify"],
  },
  {
    id: "languages",
    title: "Programming Languages",
    tag: "LANGUAGES",
    items: ["JavaScript", "TypeScript", "Python", "Java", "C++", "SQL", "DSA", "OOP"],
  },
  {
    id: "databases",
    title: "Databases",
    tag: "DATABASES",
    items: ["PostgreSQL", "Supabase", "DynamoDB", "DBMS"],
  },
];

export interface ExperienceItem {
  period: string;
  role: string;
  company: string;
  description: string;
  kind: "work" | "research";
  attachment?: { label: string; url: string; external?: boolean };
}

/** Verbatim from the previous Experience section. */
export const experiences: ExperienceItem[] = [
  {
    period: "Nov 2026 — Present",
    role: "Marketing Intern & QA Intern",
    company: "Workpunkt",
    kind: "work",
    description:
      "Currently working at Workpunkt in a dual role as a Marketing Intern and a QA (Quality Assurance) Intern.",
  },
  {
    period: "Sep 2025 — May 2026",
    role: "Full Stack Developer",
    company: "ElevenX AI",
    kind: "work",
    description:
      "Developed responsive business web applications using Next.js, React.js, and modern frontend technologies. Collaborated with designers and backend teams to implement scalable, pixel-perfect, and cross-browser compatible interfaces. Optimized performance through component-based architecture and integrated REST APIs to build end-to-end digital solutions.",
  },
  {
    period: "Feb 2025 — Aug 2025",
    role: "Marketing Lead Intern",
    company: "Ez Learn",
    kind: "work",
    description:
      "Led digital marketing campaigns across social media to increase brand visibility and drive user engagement. Collaborated with cross-functional teams to execute marketing strategies and promotional campaigns. Analyzed metrics to optimize content strategy and audience reach, while coordinating with creators to deliver consistent brand messaging.",
  },
  {
    period: "SoCTA 2025",
    role: "Research Publication",
    company: "Springer Proceedings",
    kind: "research",
    description:
      "Co-authored the research paper “Comparative Life Cycle Assessment of HDDs vs SSDs: Energy Efficiency and Carbon Footprint in Data-Centric Workloads,” exploring energy efficiency, environmental impact, and carbon footprint across the life cycles of HDDs and SSDs in data-centric and cloud-driven workloads. The research was presented at the 10th International Conference on Soft Computing: Theories and Applications (SoCTA 2025) and subsequently published in the Springer conference proceedings.",
    attachment: { label: "Read Published Paper", url: "https://lnkd.in/gYRX-WkD", external: true },
  },
];

export const socials = [
  { name: "GitHub", href: "https://github.com/Sumidson/" },
  { name: "LinkedIn", href: "https://www.linkedin.com/in/sumidson-s-henry-508081322" },
  { name: "Twitter / X", href: "https://x.com/sumidsonhenry" },
];

/** Scene index used by the HUD + navigation. `target` is an existing section id. */
export const scenes = [
  { n: "01", key: "hero", label: "Introduction", nav: "Home", target: "home" },
  { n: "02", key: "about", label: "About", nav: "About", target: "about" },
  { n: "03", key: "skill", label: "Technical Arsenal", nav: "Skills", target: "skills" },
  { n: "04", key: "exp", label: "Experience", nav: "Experience", target: "experience" },
  { n: "05", key: "proj", label: "Featured Projects", nav: "Work", target: "projects" },
  { n: "06", key: "contact", label: "Contact", nav: "Contact", target: "contact" },
] as const;

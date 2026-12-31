import { PortfolioConfig } from '@/types/os';

export const portfolioConfig: PortfolioConfig = {
  name: 'Leo Jay Eulatriz',
  role: 'Web developer & data analyst',
  headline: 'I build web apps with React and Next.js, and dashboards with Python and Power BI.',
  location: 'Iloilo City, Philippines / Remote',
  email: 'ljfeulatriz@gmail.com',
  socials: {
    github: 'https://github.com/Leeyoji',
    linkedin: 'https://www.linkedin.com/in/ljetz/',
    facebook: 'https://web.facebook.com/ljzzzy/',
    instagram: 'https://www.instagram.com/leojaykskskksk/',
  },
  bio: [
    "I'm Leo, a web developer and data analyst from Iloilo City.",
    'My background is in Information Systems, with a major in Business Application Development, at West Visayas State University in La Paz.',
    'I like clean, efficient code and interfaces that are good to use. I also work with data: Python, Power BI and R, on both SQL and NoSQL databases.',
  ],
  // Pictures go by id: public/pictures/projects/<id>.jpg, then <id>-2.jpg, <id>-3.jpg…
  projects: [
    {
      id: 'zaegis',
      title: 'Zaegis',
      tagline: 'Helps police decide where to send patrols',
      description:
        'A decision support system for police deployment. It maps where and when crime happens, and plans patrols from it.',
      part: 'Team project. I designed all of the UI and UX, built most of the frontend and backend, and handled deployment.',
      category: 'Web',
      tags: ['Next.js', 'Flask', 'Python', 'PostgreSQL (Neon)', 'PostGIS', 'Prisma', 'Tailwind CSS'],
      features: [
        'Crime dashboards by year, category and barangay',
        'Heat map of crime hotspots, animated by month or year',
        'Generated patrol schedules, by day and shift',
        'Reports exported as PowerPoint files',
      ],
      demoUrl: 'https://zaegis.vercel.app',
      featured: true,
    },
    {
      id: 'pavia-bi',
      title: 'LGU Pavia dashboards',
      tagline: 'Business intelligence for a local government',
      description:
        'A business intelligence project for the local government of Pavia. Power BI dashboards show what happened, and a Streamlit app forecasts what comes next and lets you try out policy changes.',
      category: 'Data',
      tags: ['Power BI', 'Python', 'Streamlit', 'scikit-learn', 'Plotly'],
      features: [
        'Dashboards for revenue, business permits and office budgets',
        'Revenue broken down by district, barangay and type',
        'Three-month revenue forecast',
        'Sliders that simulate how a policy change affects yearly revenue',
      ],
      demoUrl: 'https://forecastingandclustering-qyxutvqmbvtw22.streamlit.app/',
      demoNote: 'The demo sleeps when nobody uses it. If it does, press “Yes, get this app back up!”.',
      githubUrl: 'https://github.com/N0Kzs/Pavia_BI_Project',
      featured: true,
    },
    {
      id: 'tap-u',
      title: 'Tap-U',
      tagline: 'Class attendance with a tap, over NFC',
      description:
        'A mobile app that replaces the roll call: students tap an NFC card or phone, and the teacher sees who is in. Final project for our Mobile Application Development class.',
      category: 'Mobile',
      tags: ['Flutter', 'Dart', 'Firebase'],
      features: [
        'Attendance marked by an NFC tap',
        'Separate sides for teachers and students',
        'Sign in with email, Google or a fingerprint',
      ],
      githubUrl: 'https://github.com/N0Kzs/TapU',
      featured: true,
    },
    {
      id: 'glass-anomaly',
      title: 'Glass Anomaly Detector',
      tagline: 'Finds unusual samples in forensic glass data',
      description:
        'A data mining app that groups forensic glass samples by their chemistry and flags the ones that don’t fit. It uses the UCI Glass Identification dataset, 214 samples in all.',
      category: 'Data',
      tags: ['Python', 'Streamlit', 'scikit-learn', 'pandas'],
      features: [
        'K-means and hierarchical clustering, compared side by side',
        'Anomaly detection with Isolation Forest',
        'Type in your own sample to see where it lands',
      ],
      demoUrl: 'https://datamining-glassanomalydetection.streamlit.app/',
      demoNote: 'The demo sleeps when nobody uses it. If it does, press “Yes, get this app back up!”.',
      githubUrl: 'https://github.com/Leeyoji/data_mining',
      featured: true,
    },
    {
      id: 'maragtas',
      title: 'Maragtas',
      tagline: 'A 2D platformer about the legends of Panay',
      description:
        'A 2D platformer built around the legends of Panay, made by our team for a hackathon in 2023. I helped with the game design and the gameplay logic.',
      category: 'Game',
      tags: ['Godot'],
      features: [],
      videoUrl: 'https://drive.google.com/file/d/1PywxbDY6Ta3v0zOadIKbG4fgU6cMnu_P/view?usp=sharing',
    },
    {
      id: 'istronix',
      title: 'IStronix',
      tagline: 'An online shop for phones, monitors and keyboards',
      description: 'An e-commerce website for electronics, built as a group for our Cloud Computing Services class.',
      category: 'Web',
      tags: ['PHP', 'MySQL', 'JavaScript', 'jQuery', 'Bootstrap'],
      features: ['Products by category, with search', 'Customer accounts'],
    },
    {
      id: 'hr-process',
      title: 'HR process study',
      tagline: 'Hire-to-retire, mapped and redesigned',
      description:
        'A group case study of how a food distribution company in the UK moved its HR work from manual to automated with Infosys BPM. We mapped the process from hiring to retirement, looked at what slowed it down, and drew the new one.',
      category: 'Case study',
      tags: ['Business process management', 'BPMN'],
      features: [
        'Balanced scorecard, process architecture and portfolio',
        'Root causes in a fishbone diagram',
        'Current and proposed systems, with the new process in BPMN',
      ],
      documentUrl: '/documents/hr-process.pdf',
    },
    {
      id: 'performance-metrics',
      title: 'Performance metrics',
      tagline: 'How companies measure people and processes',
      description:
        'A group presentation on evaluating a business from the inside: productivity, turnover, engagement and process efficiency, with examples from Amazon, Google, McDonald’s and Accenture.',
      category: 'Case study',
      tags: ['Business performance', 'Balanced scorecard'],
      features: [
        'What healthy and unhealthy numbers look like',
        'Bottlenecks, cycle time and error rates',
        'Return on training, and skills gap analysis',
      ],
      documentUrl: '/documents/performance-metrics.pdf',
    },
  ],
  skills: [
    { title: 'Web and mobile', skills: ['React', 'Next.js', 'TypeScript', 'JavaScript', 'HTML', 'CSS', 'Tailwind CSS', 'Bootstrap', 'Flutter'] },
    { title: 'Backend', skills: ['Node.js', 'Flask', 'PHP', 'Python', 'C++', 'Prisma'] },
    { title: 'Databases', skills: ['PostgreSQL (Neon, Supabase)', 'MySQL', 'MongoDB', 'Firebase'] },
    { title: 'Data', skills: ['Power BI', 'Power Query', 'Excel', 'R', 'Streamlit', 'Google Colab'] },
    { title: 'DevOps', skills: ['Docker', 'GitHub', 'Vercel', 'Netlify'] },
    { title: 'Design', skills: ['Figma', 'Canva'] },
  ],
  experience: [
    {
      company: 'AxIS Organization',
      role: 'Board Member, Public Relations',
      period: '2024 - 2025',
      description: ['Helped design promotional posts and visuals for the organization.'],
      technologies: [],
    },
    {
      company: 'Hackathon team',
      role: 'Designer',
      period: '2023',
      description: ['Helped with the game design and gameplay logic of Maragtas, a 2D game made for a hackathon.'],
      technologies: ['Godot'],
    },
  ],
  education: [
    {
      degree: 'BS in Information Systems, major in Business Application Development',
      school: 'West Visayas State University, La Paz',
      period: 'From 2022',
    },
  ],
  wallpapers: [
    { id: 'eye', name: 'Eye', eye: true },
    { id: 'plain', name: 'Plain', eye: false },
  ],
};

/** The profiles to show, in order. */
export const SOCIAL_LINKS = (
  [
    ['GitHub', portfolioConfig.socials.github],
    ['LinkedIn', portfolioConfig.socials.linkedin],
    ['Facebook', portfolioConfig.socials.facebook],
    ['Instagram', portfolioConfig.socials.instagram],
  ] as const
).flatMap(([label, url]) => (url ? [{ label, url }] : []));

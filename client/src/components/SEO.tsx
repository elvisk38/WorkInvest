import { Helmet } from "react-helmet-async";

interface SEOProps {
  title?: string;
  description?: string;
  keywords?: string;
  url?: string;
  image?: string;
  type?: "website" | "article";
  article?: {
    publishedTime?: string;
    author?: string;
  };
  jobPosting?: {
    title: string;
    description: string;
    datePosted: string;
    validThrough: string;
    employmentType: string;
    location: string;
    salary: number;
    currency?: string;
  };
}

const BASE_URL = "https://workinvest.co.ke";
const DEFAULT_IMAGE = `${BASE_URL}/og-image.jpg`;

export function SEO({
  title = "WorkInvest | Find Jobs & Hire Talent in Kenya",
  description = "Connect with top employers and skilled professionals across Kenya. Browse thousands of jobs or post openings today. Your career journey starts here with WorkInvest.",
  keywords = "jobs Kenya, hire professionals, career, employment, Nairobi jobs, Mombasa jobs, gig economy, M-Pesa payments",
  url = BASE_URL,
  image = DEFAULT_IMAGE,
  type = "website",
  article,
  jobPosting,
}: SEOProps) {
  const fullUrl = url.startsWith("http") ? url : `${BASE_URL}${url}`;

  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta name="keywords" content={keywords} />
      <link rel="canonical" href={fullUrl} />

      {/* Open Graph */}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content={type} />
      <meta property="og:url" content={fullUrl} />
      <meta property="og:image" content={image} />
      <meta property="og:site_name" content="WorkInvest" />
      <meta property="og:locale" content="en_KE" />

      {/* Article specific */}
      {article?.publishedTime && (
        <meta property="article:published_time" content={article.publishedTime} />
      )}
      {article?.author && (
        <meta property="article:author" content={article.author} />
      )}

      {/* Twitter Card */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />

      {/* JSON-LD Structured Data for Job Postings */}
      {jobPosting && (
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "JobPosting",
            title: jobPosting.title,
            description: jobPosting.description,
            datePosted: jobPosting.datePosted,
            validThrough: jobPosting.validThrough,
            employmentType: jobPosting.employmentType,
            hiringOrganization: {
              "@type": "Organization",
              name: "WorkInvest",
              sameAs: BASE_URL,
              logo: `${BASE_URL}/logo.png`,
            },
            jobLocation: {
              "@type": "Place",
              address: {
                "@type": "PostalAddress",
                addressLocality: jobPosting.location,
                addressCountry: "KE",
              },
            },
            baseSalary: {
              "@type": "MonetaryAmount",
              currency: jobPosting.currency || "KES",
              value: {
                "@type": "QuantitativeValue",
                value: jobPosting.salary,
                unitText: "PROJECT",
              },
            },
          })}
        </script>
      )}
    </Helmet>
  );
}

export function OrganizationSchema() {
  return (
    <Helmet>
      <script type="application/ld+json">
        {JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "WorkInvest",
          url: BASE_URL,
          logo: `${BASE_URL}/logo.png`,
          description: "Kenya's leading digital gig economy platform connecting job seekers with employers.",
          address: {
            "@type": "PostalAddress",
            addressLocality: "Nairobi",
            addressCountry: "KE",
          },
          sameAs: [
            "https://twitter.com/workinvest",
            "https://www.linkedin.com/company/workinvest",
            "https://www.facebook.com/workinvest",
          ],
        })}
      </script>
    </Helmet>
  );
}

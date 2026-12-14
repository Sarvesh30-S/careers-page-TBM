import { getRolesFromDb } from "@/lib/roles";
import { PUBLIC_CAREERS_URL } from "@/lib/appConfig";
import { Role } from "@/types";

/**
 * Escapes characters for XML if not using CDATA, 
 * or sanitizes CDATA close sequence `]]>`
 */
function sanitizeCdata(str: string): string {
  if (!str) return "";
  return str.replace(/]]>/g, "]]]]><![CDATA[>");
}

/**
 * Generates formatted HTML description for Indeed
 */
function generateJobDescription(role: Role, applyUrl: string): string {
  const respHtml = (role.resp || []).map((r) => `<li>${r}</li>`).join("");
  const mustHtml = (role.must || []).map((m) => `<li>${m}</li>`).join("");
  const niceHtml =
    role.nice && role.nice.length > 0
      ? `<h3>Nice to Have:</h3><ul>${role.nice
          .map((n) => `<li>${n}</li>`)
          .join("")}</ul>`
      : "";
  const langsHtml =
    role.langs && role.langs.length > 0
      ? `<h3>Languages Preferred:</h3><p>${role.langs.join(", ")}</p>`
      : "";

  return `
    <div>
      <p><strong>About TheBoredMonkey (TBM):</strong></p>
      <p>
        TheBoredMonkey is a high-growth creative, marketing, and creator commerce agency headquartered in Lower Parel, Mumbai.
        We build needle-moving brand campaigns, high-converting creator-led content, and performance solutions for India's leading consumer brands.
      </p>

      <h3>Role Overview & Problem Statement:</h3>
      <p>${role.problem}</p>

      <h3>Key Responsibilities:</h3>
      <ul>
        ${respHtml}
      </ul>

      <h3>What We Are Looking For:</h3>
      <ul>
        ${mustHtml}
      </ul>

      ${niceHtml}
      ${langsHtml}

      <h3>Location & Work Arrangement:</h3>
      <p>
        Full-time, in-person at our office:<br/>
        TheBoredMonkey, Todi Building, Mathuradas Mills Compound, Lower Parel, Mumbai, Maharashtra 400013.
      </p>

      <h3>Compensation:</h3>
      <p>${role.pay}</p>

      <h3>How to Apply:</h3>
      <p>
        Apply directly on our careers portal: 
        <a href="${applyUrl}">${applyUrl}</a>
      </p>
    </div>
  `
    .trim()
    .replace(/\n\s+/g, "\n");
}

/**
 * Generates Indeed-compliant XML string from open roles
 */
export async function generateIndeedXml(): Promise<string> {
  const buildDate = new Date().toUTCString();
  const allRoles = await getRolesFromDb();
  const openRoles = allRoles.filter((r) => r.status === "Open");
  const baseCareersUrl = PUBLIC_CAREERS_URL.replace(/\/+$/, "");

  const jobsXml = openRoles
    .map((role) => {
      const jobType =
        (role.type || "").toLowerCase().includes("intern") ? "internship" : "fulltime";
      const expMin = Array.isArray(role.exp) ? role.exp[0] ?? 0 : 0;
      const expMax = Array.isArray(role.exp) ? role.exp[1] ?? expMin : expMin;
      const experience =
        expMin === 0 && expMax === 0
          ? "Fresher / Student"
          : `${expMin}–${expMax} years`;
      const applyUrl = `${baseCareersUrl}/?apply=${encodeURIComponent(role.id)}`;
      const description = generateJobDescription(role, applyUrl);

      return `  <job>
    <title><![CDATA[${sanitizeCdata(role.title)}]]></title>
    <date><![CDATA[${buildDate}]]></date>
    <referencenumber><![CDATA[TBM-${sanitizeCdata(role.id)}]]></referencenumber>
    <url><![CDATA[${applyUrl}]]></url>
    <company><![CDATA[TheBoredMonkey]]></company>
    <sourcename><![CDATA[TheBoredMonkey Careers]]></sourcename>
    <city><![CDATA[Mumbai]]></city>
    <state><![CDATA[Maharashtra]]></state>
    <country><![CDATA[IN]]></country>
    <postalcode><![CDATA[400013]]></postalcode>
    <streetaddress><![CDATA[Todi Building, Mathuradas Mills Compound, Lower Parel]]></streetaddress>
    <location><![CDATA[Lower Parel, Mumbai, Maharashtra, India]]></location>
    <jobtype><![CDATA[${jobType}]]></jobtype>
    <category><![CDATA[${sanitizeCdata(role.dept)}]]></category>
    <experience><![CDATA[${experience}]]></experience>
    <salary><![CDATA[${sanitizeCdata(role.pay)}]]></salary>
    <description><![CDATA[${sanitizeCdata(description)}]]></description>
  </job>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="utf-8"?>
<source>
  <publisher>TheBoredMonkey</publisher>
  <publisherurl>https://theboredmonkey.com</publisherurl>
  <lastBuildDate>${buildDate}</lastBuildDate>
${jobsXml}
</source>`;
}

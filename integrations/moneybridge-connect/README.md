# UniPathway / MoneyBridge Connect — development contract
Uses the exact portable MoneyBridge v1 client from 22d5794d0b626bdd4e7c15e593a3fc6bcca25818, blob 2110214d6d982deeacac31ddbd3b9ccc6ee23dc7, and a fixed product-bound synthetic fixture. This is not the student fee checkout, enrolment, accounting or agent commission process. No student or financial records leave UniPathway. No application runtime import or actual partner credentials are introduced.

Run locally: `node --test integrations/moneybridge-connect/contract.test.mjs`. Tests replace transport; no network or provider calls.

Future controlled acceptance requires independent MoneyBridge sandbox project and provider approvals, distinct server-only partner keys, an operator-approved sandbox HTTPS origin, tenant and finance-role binding, explicit consent, a durable idempotent intent and event contract, and authoritative invoice/settlement mapping before any real integration. Keep flags false. The synthetic GBP-to-PK example neither pays tuition nor proves PKR tuition collection, qualification enrolment, or actual remittance availability. Zoryn Pay merchant payment processing remains distinct from MoneyBridge remittance.

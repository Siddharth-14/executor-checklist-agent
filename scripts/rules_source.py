"""Source of truth for data files. Run: python3 scripts/rules_source.py
Every rule quote was copied from the institution's public page on 11 Dec 2026.
The extraction (which sentence, which document, always / if / may) was done by
Claude at build time from the fetched page text. It has not been hand-checked yet:
use the Review tab in the app to check it."""
import json, pathlib

FETCHED = "2026-12-11"
SOURCES = [
  dict(id="wbc", name="Westpac", type="Bank", url="https://www.westpac.com.au/help/lifemoments/managing-unplanned-moments/deceased-estates/deceased-estates-checklist", title="Support when someone passes away | Westpac"),
  dict(id="anz", name="ANZ", type="Bank", url="https://www.anz.com.au/personal/bank-accounts/your-account/deceased-estates/", title="Bereavement Services | ANZ"),
  dict(id="cba", name="CommBank", type="Bank", url="https://www.commbank.com.au/personal/accounts/managing-your-accounts/deceased-estates.html", title="Deceased Estate & Settlement Support When Losing a Loved One"),
  dict(id="nab", name="NAB", type="Bank", url="https://www.nab.com.au/help-support/losing-loved-ones/steps-after-notification", title="Steps after notification | NAB"),
  dict(id="asuper", name="AustralianSuper", type="Super fund", url="https://www.australiansuper.com/insurance/super-death-benefit", title="Super Death Benefit | AustralianSuper"),
  dict(id="uni", name="UniSuper", type="Super fund", url="https://unisuper.com.au/insurance/make-a-claim", title="How to make an insurance claim | UniSuper"),
  dict(id="aware", name="Aware Super", type="Super fund", url="https://aware.com.au/member/learn/how-to/make-a-death-claim", title="Superannuation Death Benefit Claim | Aware Super"),
  dict(id="cfs", name="Colonial First State", type="Super fund", url="https://www.cfs.com.au/super/claim-death-benefit", title="How to Claim a Death Benefit | CFS"),
  dict(id="tal", name="TAL", type="Life insurer", url="https://tal.com.au/claims", title="A Guide To Life Insurance Claims | TAL"),
]
for s in SOURCES: s["fetched"] = FETCHED

DOCS = {
  "death_certificate": "Death certificate (or other proof of death)",
  "will": "Will",
  "grant": "Grant of Probate or Letters of Administration",
  "will_or_grant": "Will, Probate or Letters of Administration (any one)",
  "rep_id": "ID of the executor or claimant",
  "deceased_id": "ID or proof of age of the person who died",
  "beneficiary_id": "ID of each beneficiary",
  "relationship_proof": "Proof of relationship (marriage or birth certificate)",
  "member_details": "Member details (name, dates, last address, member number)",
  "invoices": "Funeral and expense invoices or receipts",
  "solicitor_letter": "Solicitor's letter of engagement",
  "translation": "Accredited English translation",
  "medical_records": "Medical evidence (doctor's report, coroner's report, Medicare records)",
  "form": "Institution's own form",
}

# kind: always | if (stated condition) | may (the page says it may ask)
# certified: True = certified copy, False = plain copy or details, None = original or certified accepted
def R(id, inst, doc, kind, quote, when=None, certified=False, form=None, note=None):
  return dict(id=id, inst=inst, doc=doc, kind=kind, quote=quote, when=when or {}, certified=certified, form=form, note=note)

RULES = [
  # Westpac
  R("wbc-01","wbc","form","always","Completed and physically signed Deceased Customer Notification & Estate Form (PDF 388KB)", form="Deceased Customer Notification & Estate Form"),
  R("wbc-02","wbc","death_certificate","always","Proof of Death – certified copy of any one:", certified=True, note="A death certificate is one of several accepted proofs."),
  R("wbc-03","wbc","rep_id","always","1 Primary Photographic ID (like an Australian Passport)", certified=True, note="Or one primary non-photo ID plus one secondary ID."),
  R("wbc-04","wbc","will","if","Certified copy of the Will (if there's one)", when={"has_will":True}, certified=True),
  R("wbc-05","wbc","grant","if","At least $100,000. Or with a secured loan. Or you want to open an Estate of the Late trust account", when={"any":[{"sole_gte":100000},{"secured_loan":True}]}, certified=True),
  R("wbc-06","wbc","grant","may","Some accounts may still require Probate or Letters of Administration", certified=True),
  R("wbc-07","wbc","form","if","Completed and physically signed Deceased Estate Instructions & Expense Payment Form (PDF 327KB)", when={"paying_expenses":True}, form="Deceased Estate Instructions & Expense Payment Form"),
  R("wbc-08","wbc","invoices","if","Required: A copy of the invoice", when={"paying_expenses":True}),
  R("wbc-09","wbc","solicitor_letter","if","Solicitor's letter confirming they've been engaged to act on your behalf.", when={"solicitor":True}),
  R("wbc-10","wbc","translation","if","If any document is written in a language other than English, you must provide an English translation prepared by an accredited translator.", when={"non_english":True}),
  # ANZ
  R("anz-01","anz","death_certificate","always","Certified copy of the original Death Certificate", certified=True),
  R("anz-02","anz","will","if","Certified copy of the original Will (if available)", when={"has_will":True}, certified=True),
  R("anz-03","anz","form","always","Completed Estate Funds Release and Indemnity form which ANZ requires to release funds", form="Estate Funds Release and Indemnity form"),
  R("anz-04","anz","grant","if","We generally require this if the total value of Estate funds (in solely owned accounts) held with ANZ is $100,000 or more", when={"sole_gte":100000}, certified=True),
  R("anz-05","anz","grant","may","In some circumstances, we may also require Letters of Administration for Estates below this amount.", certified=True),
  R("anz-06","anz","rep_id","if","Each Authorised Estate Representative who isn't an ANZ customer will need to complete our", when={"rep_not_customer":True}, certified=True, note="ANZ's identification form, in branch or by post with certified ID."),
  # CommBank
  R("cba-01","cba","death_certificate","always","Certified copy of the Death Certificate", certified=True),
  R("cba-02","cba","will","if","Certified copy of the Will", when={"has_will":True}, certified=True),
  R("cba-03","cba","grant","if","is more than $100,000 or to discharge a solely held CommBank home loan", when={"any":[{"sole_gt":100000},{"secured_loan":True}]}, certified=True),
  R("cba-04","cba","grant","may","or we have asked you to obtain it", certified=True),
  R("cba-05","cba","rep_id","always","The person requesting must be identified", certified=None, note="CommBank account number, ID in branch, or certified ID by post."),
  R("cba-06","cba","form","always","We'll typically require the below form to release funds and close accounts", form="CommBank release-of-funds form"),
  R("cba-07","cba","invoices","if","we need to see relevant invoices or receipts", when={"paying_expenses":True}, note="Invoices and receipts don't need to be certified."),
  R("cba-08","cba","solicitor_letter","if","ask them to provide us with a letter of representation, stating that they act for the estate.", when={"solicitor":True}),
  # NAB
  R("nab-01","nab","form","always","Completed and signed Closing NAB accounts and releasing funds for a Deceased Estate form (PDF, 92KB)", form="Closing NAB accounts and releasing funds for a Deceased Estate form"),
  R("nab-02","nab","rep_id","always","Proof of identity for all Legal Personal Representatives: Government-issued photo ID such as a Driver Licence or passport", certified=None),
  R("nab-03","nab","death_certificate","if","Proof of death if notification wasn’t via the Australian Death Notification Service (ADNS)", when={"not_adns":True}, certified=None),
  R("nab-04","nab","will","if","Either a Will (if applicable) or if there’s no Will, Next of Kin proof of relationship", when={"has_will":True}, certified=None),
  R("nab-05","nab","relationship_proof","if","Either a Will (if applicable) or if there’s no Will, Next of Kin proof of relationship", when={"has_will":False}, certified=None),
  R("nab-06","nab","relationship_proof","may","we may ask for other evidence such as marriage or birth certificate or proof of a de-facto relationship", certified=None),
  R("nab-07","nab","grant","if","the total value of accounts in credit held with us is $100,000 or more", when={"all_gte":100000}, certified=None, note="NAB counts all accounts in credit, not only solely held ones."),
  R("nab-08","nab","grant","if","we have received other claims to the estate, or there’s an indication of a dispute in respect of the estate", when={"dispute":True}, certified=None),
  R("nab-09","nab","invoices","if","Receiving proof of invoice or receipt for permissible expenses", when={"paying_expenses":True}),
  # AustralianSuper
  R("asuper-01","asuper","member_details","always","The deceased member’s AustralianSuper member number"),
  R("asuper-02","asuper","member_details","always","The deceased member's full name and date of death"),
  R("asuper-03","asuper","member_details","always","The last known residential address of the deceased member"),
  R("asuper-04","asuper","form","always","The pack will include an application form for completion", form="Death benefit application form (sent in the claim pack)", note="The public page doesn't list documents. They come in the claim pack."),
  # UniSuper
  R("uni-01","uni","form","always","you can complete the online Death claim notification form", form="Death claim notification form (online)"),
  R("uni-02","uni","death_certificate","may","a certified copy of the death certificate", certified=True),
  R("uni-03","uni","deceased_id","may","a certified copy of the deceased member’s proof of identify documents", certified=True),
  R("uni-04","uni","form","may","a completed Statement of dependants form.", form="Statement of dependants form"),
  R("uni-05","uni","relationship_proof","may","We may ask about your relationship to the deceased member."),
  R("uni-06","uni","beneficiary_id","always","we’ll request payment instructions and certified proof of identity from the relevant beneficiaries.", certified=True, note="Asked for at payment, after the claim is approved."),
  # Aware Super
  R("aware-01","aware","member_details","always","When you notify us, we will need some of the member’s details such as:"),
  R("aware-02","aware","form","always","Your Case Manager will send you a claim pack and advise what documents you will need to complete.", form="Claim pack from your case manager", note="The public page doesn't list documents. They come in the claim pack."),
  R("aware-03","aware","rep_id","if","If more than one person is making a claim, each person must complete and return their own documents.", when={"multiple_claimants":True}, note="Each claimant sends their own set."),
  # CFS
  R("cfs-01","cfs","death_certificate","always","Death certificate (certified copy)", certified=True),
  R("cfs-02","cfs","deceased_id","always","Photo ID of the deceased (certified copy)", certified=True),
  R("cfs-03","cfs","rep_id","always","Photo ID for each claimant (certified copy)", certified=True),
  R("cfs-04","cfs","form","always","CFS Death Benefit Claim Form", form="CFS Death Benefit Claim Form"),
  R("cfs-05","cfs","form","if","Authority to Release Information form", when={"insurance":True}, form="Authority to Release Information form"),
  R("cfs-06","cfs","grant","if","Grant of Probate or Letters of Administration", when={"claim_as":["executor"]}, certified=None),
  R("cfs-07","cfs","will","may","Will (certified copy)", certified=True, note="The page says \"where applicable\" without saying when."),
  R("cfs-08","cfs","relationship_proof","if","Marriage or birth certificate", when={"claim_as":["spouse","child"]}, certified=True),
  # TAL
  R("tal-01","tal","deceased_id","always","Proof of their age, such as a certified copy of their birth certificate, driver's licence or passport", certified=True),
  R("tal-02","tal","will_or_grant","always","A copy of the Will, Probate or Letters of Administration to make sure the claim payments reach the correct beneficiary"),
  R("tal-03","tal","beneficiary_id","always","Proof of age and identity of the beneficiaries or Policy Owner."),
  R("tal-04","tal","death_certificate","may","A certified copy of the death certificate;", certified=True),
  R("tal-05","tal","medical_records","may","A medical report from their treating doctor or specialist;"),
  R("tal-06","tal","medical_records","may","A coroner's report; and"),
  R("tal-07","tal","medical_records","may","A Medicare History Report."),
  R("tal-08","tal","form","may","A signed Medicare or Pharmaceutical Benefits Scheme (PBS) request form;", form="Medicare or PBS request form"),
]

NOTES = {
  "wbc": ["Please send the Form and only certified copies of documents to:"],
  "anz": ["In some states (ACT, NT, TAS, and WA), it's a requirement for these documents to be certified.", "As each Estate is unique, we may need additional items to those listed above."],
  "asuper": ["Sometimes, we may need additional information depending on the claim and the beneficiaries involved."],
  "cba": ["invoices and receipts don't need to be certified."],
  "nab": ["For all estates, we’ll need the original documents or certified copies"],
  "cfs": ["the certification must include the certifier's name, title and registration number (where applicable)"],
}

# Where the pages disagree or stay vague: shown in the app as findings.
FINDINGS = [
  dict(title="Three ways to count $100,000", text="ANZ and Westpac ask for a grant at $100,000 or more in solely held accounts. CommBank says more than $100,000. NAB counts every account in credit, joint ones included.", rules=["anz-04","wbc-05","cba-03","nab-07"]),
  dict(title="Two super funds keep the list in the claim pack", text="AustralianSuper and Aware Super name the details they need to start, but the documents only arrive in a claim pack from a case manager.", rules=["asuper-04","aware-02"]),
  dict(title="\"May\" hides most of the list", text="UniSuper and TAL put most documents behind \"may\". An executor can't tell which ones will be asked for until the fund replies.", rules=["uni-02","uni-03","tal-04"]),
  dict(title="Certified or not depends on the state at ANZ", text="ANZ asks for certified copies on one line, then says certification is a requirement only in ACT, NT, TAS and WA.", rules=["anz-01"]),
]

ESTATES = [
  dict(id="e1", label="Margaret Hale, NSW, simple estate", deceased="Margaret Hale", date_of_death="2026-11-02", state="NSW", has_will=True, claim_as="executor", representative="David Hale", rep_customer_of=["cba"], solicitor=False, paying_expenses=True, not_adns=False, multiple_claimants=False, non_english=False, dispute=False,
       holdings=[dict(inst="wbc", product="Savings account", sole=True, balance=42300), dict(inst="cba", product="Everyday account", sole=True, balance=8900), dict(inst="asuper", product="Super account with insurance", insurance=True), dict(inst="tal", product="Life insurance policy")]),
  dict(id="e2", label="Peter Nguyen, VIC, large term deposit", deceased="Peter Nguyen", date_of_death="2026-10-18", state="VIC", has_will=True, claim_as="executor", representative="Linh Nguyen", rep_customer_of=[], solicitor=True, paying_expenses=False, not_adns=False, multiple_claimants=False, non_english=False, dispute=False,
       holdings=[dict(inst="anz", product="Term deposit", sole=True, balance=180000), dict(inst="nab", product="Transaction account", sole=True, balance=12000), dict(inst="uni", product="Super account"), dict(inst="cfs", product="Super account with insurance", insurance=True)]),
  dict(id="e3", label="Aroha Wilson, WA, no will", deceased="Aroha Wilson", date_of_death="2026-11-20", state="WA", has_will=False, claim_as="spouse", representative="Tane Wilson", rep_customer_of=["wbc"], solicitor=False, paying_expenses=True, not_adns=True, multiple_claimants=False, non_english=False, dispute=False,
       holdings=[dict(inst="anz", product="Savings account", sole=True, balance=64000), dict(inst="wbc", product="Home loan", sole=True, balance=0, secured_loan=True), dict(inst="nab", product="Savings account", sole=True, balance=5200), dict(inst="aware", product="Super account")]),
  dict(id="e4", label="James O'Brien, QLD, two claimants", deceased="James O'Brien", date_of_death="2026-09-29", state="QLD", has_will=True, claim_as="child", representative="Siobhan O'Brien", rep_customer_of=[], solicitor=False, paying_expenses=True, not_adns=False, multiple_claimants=True, non_english=False, dispute=False,
       holdings=[dict(inst="nab", product="Savings account", sole=True, balance=95000), dict(inst="nab", product="Joint term deposit", sole=False, balance=20000), dict(inst="cba", product="Home loan", sole=True, balance=0, secured_loan=True), dict(inst="cfs", product="Super account")]),
  dict(id="e5", label="Lina Haddad, SA, joint account", deceased="Lina Haddad", date_of_death="2026-11-11", state="SA", has_will=True, claim_as="executor", representative="Omar Haddad", rep_customer_of=["wbc"], solicitor=False, paying_expenses=False, not_adns=False, multiple_claimants=False, non_english=False, dispute=False,
       holdings=[dict(inst="wbc", product="Joint savings account", sole=False, balance=150000), dict(inst="wbc", product="Everyday account", sole=True, balance=30000), dict(inst="asuper", product="Super account"), dict(inst="uni", product="Super account"), dict(inst="tal", product="Life insurance policy")]),
]

out = pathlib.Path(__file__).resolve().parent.parent / "site" / "data"
out.mkdir(parents=True, exist_ok=True)
(out / "rules.json").write_text(json.dumps(dict(fetched=FETCHED, sources=SOURCES, docs=DOCS, rules=RULES, notes=NOTES, findings=FINDINGS), indent=1, ensure_ascii=False))
(out / "estates.json").write_text(json.dumps(ESTATES, indent=1, ensure_ascii=False))
print(len(RULES), "rules,", len(SOURCES), "sources,", len(ESTATES), "estates")

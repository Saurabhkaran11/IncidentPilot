<a id="top"></a>

[🏠 Home](../../../../README.md) › [frontend](../../../README.md) › [src](../../README.md) › [components](../README.md) › **site**

# frontend/src/components/site/

**Contents:** [Purpose](#purpose) · [Structure](#structure) · [Files](#files)

## Purpose

- Public website pieces.
- Landing demo pieces use **illustrative data** and never call the API.

## Structure

```text
site/
├── IncidentSimulation.tsx  # scripted incident replay on the landing page
├── NoteCard.tsx            # one field-note card in a list
├── SampleReceipt.tsx       # example receipt shown at the end of the simulation
├── SiteChrome.tsx          # public header and footer
├── WorkbenchPreview.tsx    # frame that makes the simulation look like the real…
└── landing/                # the landing page sections, top to bottom
    ├── Opening.tsx     # one sentence, a worked example, the main action
    ├── HowItWorks.tsx  # detect, investigate, approve, recover, receipt
    ├── Refusals.tsx    # what it refuses to do, and the test for each
    ├── Security.tsx    # the separate identities and what each may do
    ├── Connect.tsx     # what you connect today, and the setup steps (preview)
    ├── Status.tsx      # what works, what does not yet, how to run it
    ├── Questions.tsx   # questions a buyer asks first
    ├── Section.tsx     # shared section frame, headings and scroll links
    └── content.ts      # the text and data the sections share
```

## Files

- **`SiteChrome.tsx`**: public header (`SiteNav`) and footer.
- **`IncidentSimulation.tsx`**: scripted incident replay on the landing page.
- **`WorkbenchPreview.tsx`**: frame that makes the simulation look like the real workbench.
- **`SampleReceipt.tsx`**: example receipt shown at the end of the simulation.
- **`NoteCard.tsx`**: one field-note card in a list.
- **[`landing/`](landing/)**: one file per landing section (see the tree above). Every claim is limited to what the product does today; simulated data is labelled as simulated.

---

[↑ Back to top](#top)

let meta = #{
    name: "menugraph-ui-archetypes",
    description: "Elicit MenuGraph user archetypes from the code and reimagine one screen each in the capitaldistrict.io field-guide voice",
    when_to_use: "Reimagine MenuGraph screens from real user jobs in the code, using the capitaldistrict.io editorial field-guide aesthetic, without changing production deploy, DNS, or claim rules.",
    phases: [
        #{ title: "Elicit", detail: "Read the UI and name the people it already serves" },
        #{ title: "Reimagine", detail: "One screen concept per archetype" },
        #{ title: "Synthesize", detail: "One field-guide report" },
    ],
};

let archetype_schema = #{
    "type": "object",
    "required": ["archetypes"],
    "properties": #{
        "archetypes": #{
            "type": "array",
            "minItems": 4,
            "maxItems": 6,
            "items": #{
                "type": "object",
                "required": ["id", "name", "job", "evidence"],
                "properties": #{
                    "id": #{ "type": "string" },
                    "name": #{ "type": "string" },
                    "job": #{ "type": "string" },
                    "evidence": #{ "type": "string" },
                },
            },
        },
    },
};

let concept_schema = #{
    "type": "object",
    "required": ["archetype_id", "screen", "moves", "keep"],
    "properties": #{
        "archetype_id": #{ "type": "string" },
        "screen": #{ "type": "string" },
        "moves": #{ "type": "array", "maxItems": 6, "items": #{ "type": "string" } },
        "keep": #{ "type": "array", "maxItems": 5, "items": #{ "type": "string" } },
    },
};

let report_schema = #{
    "type": "object",
    "required": ["title", "report"],
    "properties": #{
        "title": #{ "type": "string" },
        "report": #{ "type": "string" },
    },
};

phase("Elicit");
let elicit_prompt = "Read the MenuGraph UI in this repo before you answer. Use read_file and grep. Start with docs/index.html, docs/app.js, docs/product-evidence/ingredient-navigator.html, docs/product-evidence/ingredient-navigator.js, docs/chat/index.html, and docs/pwa/index.html.";
elicit_prompt += " Name 4 to 6 user archetypes that the current interface already implies. Each archetype needs a short id, a name, the job they are trying to finish, and evidence that quotes a real file path and behavior.";
elicit_prompt += " Do not invent a production hostname. Do not propose deploys. Partial label terms and OCR text are candidates, not verified recipes. Package photos stay link-only unless rights are already cleared.";
let elicited = agent(elicit_prompt, #{
    label: "elicit-archetypes",
    capability_mode: "read-only",
    output_schema: archetype_schema,
});

let archetypes = [];
if elicited != () && elicited.success && elicited.output.archetypes != () && elicited.output.archetypes.len() > 0 {
    archetypes = elicited.output.archetypes;
}
if archetypes.len() == 0 {
    log("Elicit returned no archetypes. Using the code-backed fallback set.");
    archetypes = [
        #{ id: "story-reader", name: "Story reader", job: "Follow one product across years without being told a false recipe change.", evidence: "docs/product-evidence/ingredient-navigator.js partial label term rail" },
        #{ id: "proof-reviewer", name: "Proof reviewer", job: "Decide what can be said from a label photo before anything is called verified.", evidence: "docs/product-evidence/ingredient-navigator.js claim boundary and review queue" },
        #{ id: "capture-operator", name: "Capture operator", job: "Work the next Candy Wrapper Archive panel that still needs a readable ingredient crop.", evidence: "docs/product-evidence/ingredient-navigator.js CWA back-panel hunt worklist" },
        #{ id: "menu-browser", name: "Menu browser", job: "Browse historical menus by time, place, and price.", evidence: "docs/app.js time, place, and price lenses" },
        #{ id: "ask-user", name: "Ask user", job: "Ask a plain question and get a sourced answer, or a clear locked state.", evidence: "docs/app.js Ask lens and docs/chat/index.html" },
    ];
}
log("Archetypes: " + archetypes.len().to_string());

phase("Reimagine");
let jobs = [];
for archetype in archetypes {
    let prompt = "Reimagine one MenuGraph screen for a single archetype. Read the files named in the evidence before you write. Use read_file and grep. Do not edit files.";
    prompt += " Archetype id: " + archetype.id + ".";
    prompt += " Name: " + archetype.name + ".";
    prompt += " Job to finish: " + archetype.job + ".";
    prompt += " Evidence already found: " + archetype.evidence + ".";
    prompt += " Visual direction, taken from capitaldistrict.io as a field guide rather than a dashboard: organize by place and time; lead with one plain sentence; then When, Where, What is there, Good to know, and Source; group items so they can be scanned; keep type quiet; put a source line on every factual card; sound direct and local, never corporate. Do not copy that site's event copy.";
    prompt += " The new partial-label term rail on the ingredient navigator is in scope for the story reader: a term can be followed across vintages and must stay a candidate.";
    prompt += " Keep these constraints in the keep list: no uncleared package photos, no treating OCR or partial terms as verified formulations, no production hostname or DNS, no personal names, GitHub Pages and the staging worker stay separate.";
    prompt += " Return the archetype id, one screen name, up to 6 concrete interface moves, and up to 5 things the screen must keep.";
    jobs.push(#{
        prompt: prompt,
        label: "screen:" + archetype.id,
        capability_mode: "read-only",
        output_schema: concept_schema,
    });
}
let results = parallel(jobs);

let concepts = [];
let index = 0;
for result in results {
    if result != () && result.success && result.output.screen != () && result.output.archetype_id != () {
        concepts.push(result.output);
    } else {
        log("Dropped concept slot " + index.to_string());
    }
    index += 1;
}
if concepts.len() == 0 {
    complete(#{ summary: "No screen concepts were returned on this path.", concepts: [] });
}

phase("Synthesize");
let packed = json_encode(concepts);
let synth_prompt = "Write one design report that a teammate can read without the chat. Use the concept JSON below. Do not invent screens that are not in the JSON. Open with who the archetypes are, then one section per archetype with the screen name, the moves, and what must stay true.";
synth_prompt += " Close with a shared visual system in the capitaldistrict.io field-guide voice: place and time as the axes, a source line on every factual card, and no admin-dashboard chrome. Mention that partial label terms are candidates. Do not include deploy commands, secrets, DNS, or personal names.";
synth_prompt += "\n\nConcepts:\n" + packed;
let synthesis = agent(synth_prompt, #{
    label: "synthesize-report",
    capability_mode: "read-only",
    output_schema: report_schema,
});

if synthesis != () && synthesis.success && synthesis.output.report != () {
    let report_path = write_scratch_file("ui-archetypes.md", synthesis.output.report);
    complete(#{
        title: synthesis.output.title,
        path: report_path,
        report: synthesis.output.report,
        concept_count: concepts.len(),
    });
}

complete(#{
    summary: "Synthesis did not return a report.",
    concept_count: concepts.len(),
    concepts: concepts,
});

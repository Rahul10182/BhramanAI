export const searchEventsToolDefinition = {
    name: "search_local_events",
    description: "Finds local concerts, festivals, cultural events, and sports matches happening in a destination around specified travel dates.",
    inputSchema: {
        type: "object",
        properties: {
            destination: {
                type: "string",
                description: "Target city or region (e.g., 'Goa', 'Paris', 'Tokyo').",
            },
            start_date: {
                type: "string",
                description: "Trip start date in YYYY-MM-DD format.",
            },
            end_date: {
                type: "string",
                description: "Trip end date in YYYY-MM-DD format.",
            },
            category: {
                type: "string",
                enum: ["all", "concert", "festival", "sports", "cultural"],
                description: "Optional event category filter.",
            },
        },
        required: ["destination", "start_date"],
    },
};
function classifyCategory(text) {
    const lower = text.toLowerCase();
    if (lower.includes("concert") || lower.includes("music") || lower.includes("dj") || lower.includes("gig")) {
        return "concert";
    }
    if (lower.includes("cricket") || lower.includes("football") || lower.includes("match") || lower.includes("stadium") || lower.includes("marathon") || lower.includes("sport")) {
        return "sports";
    }
    if (lower.includes("festival") || lower.includes("carnival") || lower.includes("fair") || lower.includes("mela")) {
        return "festival";
    }
    return "cultural";
}
function getFallbackEvents(destination, startDate, endDate, category) {
    const start = new Date(startDate || Date.now());
    const day1 = start.toISOString().split("T")[0];
    const day2 = new Date(start.getTime() + 86400000).toISOString().split("T")[0];
    const day3 = endDate || new Date(start.getTime() + 2 * 86400000).toISOString().split("T")[0];
    const items = [
        {
            id: "evt-1",
            title: `${destination} Live Music & Acoustic Night`,
            category: "concert",
            date: day1,
            venue: `Central Amphitheatre, ${destination}`,
            description: `Evening live band and indie music showcase featuring regional and touring artists in ${destination}.`,
            estimatedPrice: 1200,
            source: "curated",
        },
        {
            id: "evt-2",
            title: `${destination} Heritage & Street Food Festival`,
            category: "festival",
            date: day2,
            venue: `Old Quarter Promenade, ${destination}`,
            description: `Open-air cultural bazaar celebrating local artisans, folk performances, and signature regional street food.`,
            estimatedPrice: 500,
            source: "curated",
        },
        {
            id: "evt-3",
            title: `${destination} City Derby / Regional Sports Fixture`,
            category: "sports",
            date: day2,
            venue: `${destination} Municipal Stadium`,
            description: `Local stadium sporting fixture and fan-zone atmosphere during your travel window.`,
            estimatedPrice: 900,
            source: "curated",
        },
        {
            id: "evt-4",
            title: `Sunset Cultural & Traditional Arts Showcase`,
            category: "cultural",
            date: day3,
            venue: `Cultural Kala Kendra, ${destination}`,
            description: `Curated evening showcase of classical dance, storytelling, and crafts native to ${destination}.`,
            estimatedPrice: 750,
            source: "curated",
        },
    ];
    if (category && category !== "all") {
        return items.filter((i) => i.category === category);
    }
    return items;
}
export async function executeSearchEventsTool(args) {
    const destination = String(args?.destination || "").trim();
    const start_date = String(args?.start_date || new Date().toISOString().split("T")[0]);
    const end_date = String(args?.end_date || start_date);
    const category = String(args?.category || "all");
    if (!destination) {
        return {
            content: [{ type: "text", text: JSON.stringify({ error: "Destination is required", events: [] }) }],
        };
    }
    const tavilyKey = process.env.TAVILY_API_KEY;
    if (tavilyKey) {
        try {
            const monthLabel = new Date(start_date).toLocaleDateString("en-US", { month: "long", year: "numeric" });
            const catQuery = category === "all" ? "concerts festivals sports matches events" : category;
            const response = await fetch("https://api.tavily.com/search", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    api_key: tavilyKey,
                    query: `${destination} ${catQuery} ${monthLabel} ${start_date}`,
                    max_results: 5,
                    search_depth: "basic",
                }),
            });
            if (response.ok) {
                const data = await response.json();
                const results = Array.isArray(data?.results) ? data.results : [];
                if (results.length > 0) {
                    const events = results.map((r, idx) => ({
                        id: `tavily-evt-${idx + 1}`,
                        title: String(r.title || `${destination} Local Event`).slice(0, 120),
                        category: category !== "all" ? category : classifyCategory(`${r.title} ${r.content}`),
                        date: start_date,
                        venue: destination,
                        description: String(r.content || "").slice(0, 260),
                        estimatedPrice: 1000,
                        url: r.url,
                        source: "tavily",
                    }));
                    return {
                        content: [
                            {
                                type: "text",
                                text: JSON.stringify({ destination, start_date, end_date, events }, null, 2),
                            },
                        ],
                    };
                }
            }
        }
        catch (err) {
            console.error("Events MCP Tavily search failed, using curated fallback:", err.message);
        }
    }
    const fallbackEvents = getFallbackEvents(destination, start_date, end_date, category);
    return {
        content: [
            {
                type: "text",
                text: JSON.stringify({ destination, start_date, end_date, events: fallbackEvents }, null, 2),
            },
        ],
    };
}

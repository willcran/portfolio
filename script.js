
const LASTFM_USERNAME = "mr_awesomesauce";
const LASTFM_API_KEY = "ab84a1134ca898660e5c84a313ce3c5d";

const listeningStatus = document.querySelector("#listening-status");
const listeningLabel = document.querySelector("#listening-label");
const listeningTrack = document.querySelector("#listening-track");
const listeningArtwork = document.querySelector("#listening-artwork");
const listeningArtist = document.querySelector("#listening-artist");

const USERNAME = "willcran";
const API = "https://api.github.com";

const grid = document.querySelector("#repo-grid");
const search = document.querySelector("#search");
const languageFilters = document.querySelector("#language-filters");
const empty = document.querySelector("#repo-empty");
const notice = document.querySelector("#api-notice");

let repositories = [];
let selectedFilter = "";

const languageColors = {
    "JavaScript": "#f1e05a",
    "TypeScript": "#3178c6",
    "Python": "#3572A5",
    "Kotlin": "#A97BFF",
    "Java": "#b07219",
    "HTML": "#e34c26",
    "CSS": "#663399",
    "C": "#555555",
    "C++": "#f34b7d",
    "C#": "#178600",
    "Shell": "#89e051",
    "Dart": "#00B4AB",
    "Go": "#00ADD8",
    "Rust": "#dea584",
    "PHP": "#4F5D95",
    "Ruby": "#701516",
    "Swift": "#F05138",
    "Vue": "#41b883",
    "Svelte": "#ff3e00",
    "Jupyter Notebook": "#DA5B0B",
    "PowerShell": "#012456",
    "Makefile": "#427819",
    "Dockerfile": "#384d54",
    "Markdown": "#083fa1"
};

function getLanguageColor(language) {
    return languageColors[language] || "#8b949e";
}

const escapeHTML = (value = "") =>
    String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));

function formatDate(value) {
    if (!value) return "No recent activity";

    const date = new Date(value);

    return `Updated ${date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric"
    })}`;
}

function renderRepositories() {
    const term = search.value.trim().toLowerCase();

    const selectedLanguages = selectedFilter
        ? selectedFilter.startsWith("[")
            ? JSON.parse(selectedFilter)
            : [selectedFilter]
        : [];

    let shown = repositories.filter(repo => {
        const matchesTerm = `${repo.name} ${repo.description || ""} ${repo.language || ""}`
            .toLowerCase()
            .includes(term);

        const matchesLanguage = !selectedLanguages.length ||
            selectedLanguages.includes(repo.language);

        return matchesTerm && matchesLanguage;
    });

    shown.sort((a, b) => a.name.localeCompare(b.name));

    grid.innerHTML = shown.map(repo => `
        <article class="repo">
            <div class="repo-top">
                <a class="repo-name" href="${escapeHTML(repo.html_url)}" target="_blank" rel="noreferrer">${escapeHTML(repo.name)}</a>
                <span class="repo-icon" aria-label="Public repository" title="Public repository">↗</span>
            </div>

            <p class="repo-desc">${escapeHTML(repo.description || "No description has been added yet.")}</p>

            <div class="repo-bottom">
                <span class="language">
                    ${repo.language
                        ? `<i class="dot" aria-hidden="true"></i>${escapeHTML(repo.language)}`
                        : "Language not specified"}
                </span>

                <span class="repo-meta">
                    <span title="Stars">☆ ${repo.stargazers_count}</span>
                    <span title="Forks">⑂ ${repo.forks_count}</span>
                </span>
            </div>

            <div class="repo-bottom" style="margin-top:12px">
                <span>${formatDate(repo.updated_at)}</span>
            </div>
        </article>
    `).join("");

    empty.classList.toggle("hidden", shown.length !== 0);
}

function addLanguageChip(language, label, count) {
    const chip = document.createElement("md-filter-chip");

    chip.dataset.language = language;
    chip.label = `${label} (${count})`;
    chip.selected = language === selectedFilter;

    const chipLanguages = language
        ? language.startsWith("[")
            ? JSON.parse(language)
            : [language]
        : [];

    if (chipLanguages.length) {
        const dot = document.createElement("span");

        dot.slot = "icon";
        dot.className = "filter-language-dot";
        dot.style.backgroundColor = getLanguageColor(chipLanguages[0]);

        chip.appendChild(dot);
    }

    languageFilters.appendChild(chip);
}

async function loadPortfolio() {
    try {
        const profileResponse = await fetch(`${API}/users/${USERNAME}`, {
            headers: {
                Accept: "application/vnd.github+json"
            },
        });

        if (!profileResponse.ok) {
            throw new Error(
                profileResponse.status === 403 || profileResponse.status === 429
                    ? "GitHub has temporarily rate-limited requests. Try refreshing in a little while."
                    : `GitHub profile request failed (${profileResponse.status}).`
            );
        }

        const profile = await profileResponse.json();

        document.querySelector('meta[name="description"]').content =
            profile.bio || `Projects and open-source work by ${profile.login}.`;

        const avatar = document.querySelector("#avatar");

        avatar.src = profile.avatar_url;
        avatar.alt = `${profile.login}'s GitHub profile picture`;

        document.querySelector("#profile-name").textContent =
            profile.name || profile.login;

        document.querySelector("#bio").textContent =
            profile.bio || "No GitHub bio added yet.";

        // document.querySelector("#nav-github").href = profile.html_url;
        document.querySelector("#profile-button").href = profile.html_url;
        document.querySelector("#all-repos").href =
            `${profile.html_url}?tab=repositories`;

        document.querySelector("#stats").innerHTML = `
            <span class="stat"><strong>${profile.public_repos}</strong> public repositories</span>
            <span class="stat"><strong>${profile.followers}</strong> followers</span>
            <span class="stat"><strong>${profile.following}</strong> following</span>
        `;

        document.querySelector("#profile-status").textContent = "";

        const repoResponse = await fetch(
            `${API}/users/${USERNAME}/repos?type=owner&sort=updated&per_page=100`,
            {
                headers: {
                    Accept: "application/vnd.github+json"
                },
                cache: "no-store"
            }
        );

        if (!repoResponse.ok) {
            throw new Error(
                "Your profile loaded, but GitHub could not provide the repository list right now."
            );
        }

        repositories = (await repoResponse.json()).filter(
            repo => !repo.archived && !repo.private
        );

        const languages = [...new Set(
            repositories.map(repo => repo.language).filter(Boolean)
        )].sort((a, b) => a.localeCompare(b));

        // Clear existing filter chips.
        languageFilters.innerHTML = "";

        // All languages chip.
        addLanguageChip("", "All languages", repositories.length);

        // Language groups.
        const languageGroups = [
            {
                label: "Web Development",
                languages: ["HTML", "CSS", "JavaScript", "TypeScript"]
            }
        ];

        languageGroups.forEach(group => {
            const availableLanguages = group.languages.filter(
                language => languages.includes(language)
            );

            if (!availableLanguages.length) return;

            const count = repositories.filter(
                repo => availableLanguages.includes(repo.language)
            ).length;

            addLanguageChip(
                JSON.stringify(availableLanguages),
                group.label,
                count
            );
        });

        // Individual language chips.
        languages.forEach(language => {
            if (["HTML", "CSS", "JavaScript", "TypeScript"].includes(language)) return;

            const count = repositories.filter(
                repo => repo.language === language
            ).length;

            addLanguageChip(language, language, count);
        });

        renderRepositories();

    } catch (error) {
        document.querySelector("#profile-status").textContent =
            "Could not refresh live GitHub data.";

        notice.innerHTML =
            `${error.message} The page still links to <a class=highlight href="github.com/${USERNAME}">github.com/${USERNAME}</a>. If this continues, check your connection or GitHub API status.`;

        notice.classList.remove("hidden");

        if (!repositories.length) {
            grid.innerHTML = "";

            empty.innerHTML =
                `Repositories could not be loaded. Open the <a class=highlight href="github.com/${USERNAME}">GitHub</a> profile to view them.`;

            empty.classList.remove("hidden");
        }
    }
}

// Repository search.
search.addEventListener("input", renderRepositories);

// Material Web filter-chip selection.
languageFilters.addEventListener("click", event => {
    const chip = event.target.closest("md-filter-chip");

    if (!chip) return;

    selectedFilter = chip.dataset.language || "";

    languageFilters.querySelectorAll("md-filter-chip").forEach(item => {
        item.selected = item === chip;
    });

    renderRepositories();
});

// Load GitHub profile and repositories.
loadPortfolio();

// Last.fm listening status.
async function updateListeningStatus() {
    const params = new URLSearchParams({
        method: "user.getRecentTracks",
        user: LASTFM_USERNAME,
        api_key: LASTFM_API_KEY,
        format: "json",
        limit: "1"
    });

    try {
        const response = await fetch(
            `https://ws.audioscrobbler.com/2.0/?${params}`
        );

        if (!response.ok) {
            throw new Error("Last.fm request failed");
        }

        const data = await response.json();

        if (data.error) {
            throw new Error(data.message || "Last.fm API error");
        }

        const tracks = data.recenttracks?.track;
        const track = Array.isArray(tracks) ? tracks[0] : tracks;

        if (!track) {
            listeningStatus.classList.remove("is-playing");
            listeningLabel.textContent = "No recent listening activity";
            listeningTrack.textContent = "No track available";
            listeningArtist.textContent = "";
            listeningArtwork.hidden = true;

            return;
        }

        const isPlaying = track["@attr"]?.nowplaying === "true";
        const artist = track.artist?.["#text"] || "Unknown artist";

        const images = track.image || [];

        const artwork = images.find(image =>
            image.size === "extralarge" && image["#text"]
        ) || images.find(image =>
            image.size === "large" && image["#text"]
        ) || images.find(image => image["#text"]);

        listeningStatus.classList.toggle("is-playing", isPlaying);

        listeningLabel.textContent = isPlaying
            ? "Now playing"
            : "Last played";

        listeningTrack.textContent = track.name || "Unknown track";
        listeningArtist.textContent = artist;

        listeningTrack.href = track.url ||
            `https://www.last.fm/user/${encodeURIComponent(LASTFM_USERNAME)}`;

        if (artwork?.["#text"]) {
            listeningArtwork.src = artwork["#text"];
            listeningArtwork.alt = `Album artwork for ${track.name}`;
            listeningArtwork.hidden = false;
        } else {
            listeningArtwork.removeAttribute("src");
            listeningArtwork.alt = "";
            listeningArtwork.hidden = true;
        }

    } catch (error) {
        console.error("Last.fm status error:", error);

        listeningStatus.classList.remove("is-playing");
        listeningLabel.textContent = "Status unavailable";
        listeningTrack.textContent = "View Last.fm profile";
        listeningArtist.textContent = "";

        listeningTrack.href =
            `https://www.last.fm/user/${encodeURIComponent(LASTFM_USERNAME)}`;

        listeningArtwork.hidden = true;
    }
}

updateListeningStatus();
setInterval(updateListeningStatus, 30000);

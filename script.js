
const LISTENBRAINZ_USERNAME = "willcran";
const LISTENBRAINZ_API = "https://api.listenbrainz.org/1";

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

        languageFilters.innerHTML = "";

        addLanguageChip("", "All languages", repositories.length);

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
            `${error.message} The page still links to <a class=highlight href="https://github.com/${USERNAME}">github.com/${USERNAME}</a>. If this continues, check your connection or GitHub API status.`;

        notice.classList.remove("hidden");

        if (!repositories.length) {
            grid.innerHTML = "";

            empty.innerHTML =
                `Repositories could not be loaded. Open the <a class=highlight href="https://github.com/${USERNAME}">GitHub</a> profile to view them.`;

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


// ListenBrainz listening status.

function getArtworkCandidates(metadata) {
    const additional = metadata.additional_info || {};
    const mapping = metadata.mbid_mapping || {};

    const candidates = [];

    // Direct artwork URL, if supplied by the scrobbling client.
    if (additional.artwork_url) {
        candidates.push(additional.artwork_url);
    }

    // Exact Cover Art Archive image.
    if (mapping.caa_release_mbid && mapping.caa_id) {
        candidates.push(
            `https://coverartarchive.org/release/${mapping.caa_release_mbid}/${mapping.caa_id}-500.jpg`
        );
    }

    // Release artwork.
    const releaseMBID =
        mapping.caa_release_mbid ||
        mapping.release_mbid ||
        additional.release_mbid;

    if (releaseMBID) {
        candidates.push(
            `https://coverartarchive.org/release/${releaseMBID}/front-500`
        );
    }

    // Release group artwork fallback.
    if (mapping.release_group_mbid) {
        candidates.push(
            `https://coverartarchive.org/release-group/${mapping.release_group_mbid}/front-500`
        );
    }

    return [...new Set(candidates)];
}

function setListeningArtwork(metadata, title) {
    const candidates = getArtworkCandidates(metadata);

    listeningArtwork.onerror = null;
    listeningArtwork.onload = null;

    if (!candidates.length) {
        listeningArtwork.removeAttribute("src");
        listeningArtwork.alt = "";
        listeningArtwork.hidden = true;
        return;
    }

    let index = 0;

    listeningArtwork.alt = `Album artwork for ${title}`;
    listeningArtwork.hidden = false;

    function tryNextArtwork() {
        if (index >= candidates.length) {
            listeningArtwork.onerror = null;
            listeningArtwork.onload = null;
            listeningArtwork.removeAttribute("src");
            listeningArtwork.hidden = true;
            return;
        }

        listeningArtwork.src = candidates[index++];
    }

    listeningArtwork.onerror = tryNextArtwork;
    listeningArtwork.onload = () => {
        listeningArtwork.hidden = false;
    };

    tryNextArtwork();
}

async function updateListeningStatus() {
    const username = encodeURIComponent(LISTENBRAINZ_USERNAME);

    const profileURL =
        `https://listenbrainz.org/user/${username}`;

    try {
        // Check currently playing track.
        const playingResponse = await fetch(
            `${LISTENBRAINZ_API}/user/${username}/playing-now`,
            { cache: "no-store" }
        );

        if (!playingResponse.ok) {
            throw new Error(
                `ListenBrainz request failed (${playingResponse.status})`
            );
        }

        const playingData = await playingResponse.json();

        let track = playingData.payload?.playing_now
            ? playingData.payload?.listens?.[0]
            : null;

        const isPlaying = Boolean(track);

        // Otherwise retrieve the most recently played track.
        if (!track) {
            const recentResponse = await fetch(
                `${LISTENBRAINZ_API}/user/${username}/listens?count=1`,
                { cache: "no-store" }
            );

            if (!recentResponse.ok) {
                throw new Error(
                    `ListenBrainz history request failed (${recentResponse.status})`
                );
            }

            const recentData = await recentResponse.json();
            track = recentData.payload?.listens?.[0];
        }

        if (!track) {
            listeningStatus.classList.remove("is-playing");
            listeningLabel.textContent = "No recent listening activity";
            listeningTrack.textContent = "No track available";
            listeningArtist.textContent = "";
            listeningArtwork.hidden = true;

            return;
        }

        const metadata = track.track_metadata || {};
        const additional = metadata.additional_info || {};

        const title = metadata.track_name || "Unknown track";
        const artist = metadata.artist_name || "Unknown artist";

        listeningStatus.classList.toggle("is-playing", isPlaying);

        listeningLabel.textContent = isPlaying
            ? "Now playing"
            : "Last played";

        listeningTrack.textContent = title;
        listeningArtist.textContent = artist;

        listeningTrack.href =
            additional.origin_url || profileURL;

        // Retrieve album artwork.
        setListeningArtwork(metadata, title);

    } catch (error) {
        console.error("ListenBrainz status error:", error);

        listeningStatus.classList.remove("is-playing");
        listeningLabel.textContent = "Status unavailable";
        listeningTrack.textContent = "View ListenBrainz profile";
        listeningArtist.textContent = "";

        listeningTrack.href = profileURL;

        listeningArtwork.onerror = null;
        listeningArtwork.onload = null;
        listeningArtwork.removeAttribute("src");
        listeningArtwork.hidden = true;
    }
}


updateListeningStatus();
setInterval(updateListeningStatus, 30000);

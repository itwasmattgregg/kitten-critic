// Canned API responses in the shapes Unsplash and Pexels document. Used by the
// stand-in server for browser tests (mock-apis.mjs) and by the unit tests.

export const unsplashPage = {
  total: 2,
  total_pages: 1,
  results: [
    {
      id: "LBI7cgq3pbM",
      width: 3024,
      height: 4032,
      description: null,
      alt_description: "orange tabby kitten on brown wooden table",
      urls: {
        raw: "https://images.unsplash.com/photo-1574158622682-e40e69881006?ixid=M3wxMjA3fDB8MXxzZWFyY2h8MXx8a2l0dGVu&ixlib=rb-4.0.3",
        regular:
          "https://images.unsplash.com/photo-1574158622682-e40e69881006?w=1080",
      },
      links: {
        html: "https://unsplash.com/photos/orange-tabby-kitten-LBI7cgq3pbM",
        download_location:
          "https://api.unsplash.com/photos/LBI7cgq3pbM/download",
      },
      user: {
        name: "Kim Davies",
        links: { html: "https://unsplash.com/@kimdavies" },
      },
    },
    {
      id: "Tn8DLxwuDMA",
      width: 4000,
      height: 6000,
      description: "Sleepy",
      alt_description: null,
      urls: {
        raw: "https://images.unsplash.com/photo-1533738363-b7f9aef128ce?ixid=M3wxMjA3fDB8MXxzZWFyY2h8Mnx8a2l0dGVu",
      },
      links: { html: "https://unsplash.com/photos/Tn8DLxwuDMA" },
      user: {
        name: "Lee Wong",
        links: { html: "https://unsplash.com/@leewong" },
      },
    },
    // entries the site must refuse: an image on another host, and no author
    {
      id: "badhost0001",
      width: 100,
      height: 100,
      urls: { raw: "https://evil.example/tracker.gif?ixid=1" },
      links: { html: "https://unsplash.com/photos/badhost0001" },
      user: { name: "Mallory", links: { html: "https://unsplash.com/@m" } },
    },
    {
      id: "noauthor001",
      width: 100,
      height: 100,
      urls: { raw: "https://images.unsplash.com/photo-1?ixid=1" },
      links: { html: "https://unsplash.com/photos/noauthor001" },
      user: {},
    },
  ],
};

export const pexelsPage = {
  page: 1,
  per_page: 80,
  total_results: 1,
  photos: [
    {
      id: 1170986,
      width: 3456,
      height: 5184,
      url: "https://www.pexels.com/photo/grey-kitten-on-floor-1170986/",
      photographer: "Sam Rivera",
      photographer_url: "https://www.pexels.com/@samrivera",
      alt: "grey kitten on floor",
      src: {
        original:
          "https://images.pexels.com/photos/1170986/pexels-photo-1170986.jpeg",
        large:
          "https://images.pexels.com/photos/1170986/pexels-photo-1170986.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
      },
    },
    // refused: image hosted somewhere else
    {
      id: 42,
      width: 10,
      height: 10,
      url: "https://www.pexels.com/photo/x-42/",
      photographer: "Mallory",
      photographer_url: "https://www.pexels.com/@m",
      alt: "x",
      src: { original: "http://images.pexels.com.evil.example/x.jpeg" },
    },
  ],
};

// RescueGroups.org v5 (JSON:API): animals in `data`, their rescue, pictures
// and location in `included`.
export const rescueGroupsPage = {
  meta: { count: 4, countReturned: 4, pageReturned: 1, limit: 100, pages: 1 },
  data: [
    {
      type: "animals",
      id: "10011",
      attributes: {
        name: "biscuit",
        ageGroup: "Baby",
        sex: "Male",
        url: "https://happypaws.example/adopt/biscuit",
        pictureThumbnailUrl:
          "https://cdn.rescuegroups.org/1234/pictures/animals/10011/1_100.jpg",
        updatedDate: "2026-12-28T10:00:00Z",
      },
      relationships: {
        orgs: { data: [{ type: "orgs", id: "1234" }] },
        pictures: { data: [{ type: "pictures", id: "501" }] },
        locations: { data: [{ type: "locations", id: "77" }] },
      },
    },
    {
      // no listing page of its own: falls back to the rescue's website
      type: "animals",
      id: "10012",
      attributes: { name: "Mochi", ageGroup: "Baby" },
      relationships: {
        orgs: { data: [{ type: "orgs", id: "1234" }] },
        pictures: { data: [{ type: "pictures", id: "502" }] },
      },
    },
    {
      // from a rescue that asked to be left out (see ADOPTABLE_BLOCKED_ORGS)
      type: "animals",
      id: "10013",
      attributes: {
        name: "Pepper",
        ageGroup: "Baby",
        url: "https://other.example/pepper",
      },
      relationships: {
        orgs: { data: [{ type: "orgs", id: "9999" }] },
        pictures: { data: [{ type: "pictures", id: "503" }] },
      },
    },
    {
      // refused: its picture is not on RescueGroups' image host
      type: "animals",
      id: "10014",
      attributes: {
        name: "Shadow",
        ageGroup: "Baby",
        url: "https://happypaws.example/adopt/shadow",
      },
      relationships: {
        orgs: { data: [{ type: "orgs", id: "1234" }] },
        pictures: { data: [{ type: "pictures", id: "504" }] },
      },
    },
    {
      // refused: not a kitten
      type: "animals",
      id: "10015",
      attributes: {
        name: "Grandpa",
        ageGroup: "Senior",
        url: "https://happypaws.example/adopt/grandpa",
      },
      relationships: {
        orgs: { data: [{ type: "orgs", id: "1234" }] },
        pictures: { data: [{ type: "pictures", id: "501" }] },
      },
    },
  ],
  included: [
    {
      type: "orgs",
      id: "1234",
      attributes: {
        name: "Happy Paws Rescue",
        city: "Austin",
        state: "TX",
        url: "happypaws.example",
      },
    },
    {
      type: "orgs",
      id: "9999",
      attributes: { name: "Other Rescue", url: "https://other.example" },
    },
    {
      type: "locations",
      id: "77",
      attributes: { city: "Round Rock", state: "TX" },
    },
    {
      type: "pictures",
      id: "501",
      attributes: {
        order: 1,
        small: {
          url: "https://cdn.rescuegroups.org/1234/pictures/animals/10011/1_260.jpg",
          resolutionX: 260,
          resolutionY: 347,
        },
        large: {
          url: "https://cdn.rescuegroups.org/1234/pictures/animals/10011/1_500.jpg",
          resolutionX: 500,
          resolutionY: 667,
        },
        original: {
          url: "https://cdn.rescuegroups.org/1234/pictures/animals/10011/1.jpg",
          resolutionX: 1200,
          resolutionY: 1600,
        },
      },
    },
    {
      type: "pictures",
      id: "502",
      attributes: {
        large: {
          url: "https://cdn.rescuegroups.org/1234/pictures/animals/10012/1_500.jpg",
        },
      },
    },
    {
      type: "pictures",
      id: "503",
      attributes: {
        large: {
          url: "https://cdn.rescuegroups.org/9999/pictures/animals/10013/1_500.jpg",
        },
      },
    },
    {
      type: "pictures",
      id: "504",
      attributes: { large: { url: "https://evil.example/tracker.gif" } },
    },
  ],
};

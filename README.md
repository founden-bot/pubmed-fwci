# FWCI for Google Scholar & PubMed, by Frontier

A free browser add-on that shows **field-weighted citation impact (FWCI)** where researchers already look papers up: in Google Scholar's search results, on Google Scholar profiles and in PubMed. For Firefox 140 and later, Chrome and Edge.

![A Google Scholar profile with a Citation impact box above the list and an FWCI under each paper](docs/scholar.png)

FWCI is a paper's citations against those expected for papers of the same field, type and year. 1.00 is what is expected, 2.00 is twice that. A raw count cannot tell a well cited mathematics paper from an ordinary oncology one; this can.

## In Google Scholar's search results

- **A line under each result:** its FWCI, and Top 1% or Top 10% when it is. Retracted papers are marked. "Cited by" pages and your library work the same way.
- **Sort the page by FWCI**, and back to Scholar's order, with one button.
- A result is recognised by the DOI, arXiv number or PubMed ID in its link, and otherwise by its whole title and year. A short title without an identifier is left alone.

![Google Scholar results with an FWCI under each paper](docs/search.png)

## On a Google Scholar profile

- **A Citation impact box:** the average FWCI of the researcher's papers, how many are among the 10% most cited of their field, type and year, and the share of citing papers written by others.
- **A line under each paper:** its FWCI, and Top 1% or Top 10% when it is. Retracted papers are marked.
- **Sort the list by FWCI**, and back to Scholar's order, with one button.

The profile's owner is found by the papers: the add-on looks up a few titles and takes the author who wrote them and carries the profile's name. A record that OpenAlex holds in two parts is read as one.

## On PubMed

- **In search results, similar articles and "cited by" lists:** one line under each paper, for example `FWCI 3.21 · Top 10% · 214 citations`, and a button that sorts the page by FWCI.
- **On a paper's own page:** a Citation impact box with the same figures in words, how many of the citing papers share no author with it, and links to a fuller check, citation alerts and its authors' records on [Frontier](https://frontierresearch.co/check).

![PubMed results sorted by FWCI, with a line of figures under each paper](docs/results.png)

## What it reads and what it sends

- It runs on scholar.google.com and pubmed.ncbi.nlm.nih.gov only, and its one other permission is to keep what it read in your browser's own storage.
- It sends the identifiers of the papers on the page (DOI, arXiv number, PubMed ID), or the titles of those without one and of up to eight papers of a profile, to [OpenAlex](https://openalex.org), a nonprofit index of research, with no cookie and no address of the page.
- It opens and reads nothing more of Google Scholar or PubMed than the page in front of you.
- Frontier gets nothing. A page of ours opens only when you click its link. The whole [privacy policy](PRIVACY.md).
- Figures are kept for 30 days. OpenAlex gives each network a free daily allowance, enough for several hundred pages of results with identifiers in their links. A title costs ten times an identifier, so when the allowance runs low titles are looked up only when you ask. When it is used up, the page says so and at what hour it renews.

These figures are OpenAlex's. Scopus and SciVal calculate an FWCI from their own index, so theirs differ, and OpenAlex counts fewer citing documents than Google Scholar. It calculates no FWCI for some document types and very new papers.

This add-on is not made or endorsed by Google or by the National Library of Medicine, which runs PubMed.

## Build and test

```sh
sh build.sh               # dist/fwci-scholar-pubmed.zip, from addon/ as it is: no bundler, no minified code
node --test test/*.mjs
```

## 中文

在 Google Scholar 检索结果、学者主页和 PubMed 上直接显示论文的 **FWCI（领域加权引用影响力）**。检索结果：每篇论文下显示 FWCI 和前 1%、前 10% 标记，并可按 FWCI 排序。学者主页：平均 FWCI、前 10% 论文、他引比例，每篇论文下显示 FWCI，并可按 FWCI 排序。PubMed：检索结果和论文页面显示 FWCI、引用百分位和被引次数，标出已撤稿论文。界面随浏览器语言显示中文或英文。

数据来自非营利科研索引 OpenAlex，发送的只有页面上论文的编号（DOI、arXiv 编号或 PubMed ID）或标题；检索词和账号信息不会发送，Frontier 不会收到任何信息。

MIT licence. Questions and wrong figures: please open an issue with the profile's address or the PubMed ID.

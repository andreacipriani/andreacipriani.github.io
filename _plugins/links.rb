# Links to other sites, written in Markdown, open in a new tab.
Jekyll::Hooks.register([:pages, :documents], :post_convert) do |doc|
  next unless doc.content.is_a?(String)

  own = doc.site.config["url"]
  doc.content = doc.content.gsub(/<a href="(https?:[^"]*)"(?![^>]*target=)/) do |link|
    Regexp.last_match(1).start_with?(own) ? link : %(#{link} target="_blank" rel="noopener")
  end
end

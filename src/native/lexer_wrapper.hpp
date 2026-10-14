#ifndef ADL_LEXER_WRAPPER_H
#define ADL_LEXER_WRAPPER_H

#include <napi.h>
#include <memory>
#include <vector>
#include <string>

// Include from submodule
#include "lexer.hpp"
#include "exceptions.hpp"

class LexerWrapper : public Napi::ObjectWrap<LexerWrapper> {
public:
    static Napi::Object Init(Napi::Env env, Napi::Object exports);
    static Napi::Object NewInstance(Napi::Env env);
    
    LexerWrapper(const Napi::CallbackInfo& info);
    ~LexerWrapper();

private:
    static Napi::FunctionReference constructor;
    
    // Instance methods
    Napi::Value Tokenize(const Napi::CallbackInfo& info);
    Napi::Value TokenizeFile(const Napi::CallbackInfo& info);
    Napi::Value GetTokens(const Napi::CallbackInfo& info);
    Napi::Value GetNonWhitespaceTokens(const Napi::CallbackInfo& info);
    Napi::Value GetErrors(const Napi::CallbackInfo& info);
    Napi::Value Reset(const Napi::CallbackInfo& info);
    
    // Static methods
    static Napi::Value TokenTypeToString(const Napi::CallbackInfo& info);
    static Napi::Value GetTokenTypes(const Napi::CallbackInfo& info);
    
    // Internal helpers
    Napi::Object TokenToJS(Napi::Env env, PToken token);
    std::vector<PToken> CollectAllTokens();
    void ClearState();
    
    // State
    std::unique_ptr<Lexer> lexer_;
    std::vector<std::string> errors_;
    bool tokenized_ = false;
};

#endif // ADL_LEXER_WRAPPER_H